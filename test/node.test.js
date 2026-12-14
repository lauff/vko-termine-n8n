'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { VkoTermine } = require('../dist/nodes/VkoTermine/VkoTermine.node');
const { VkoTermineApi } = require('../dist/credentials/VkoTermineApi.credentials');
const { fakeExecuteContext } = require('./helpers');

const node = new VkoTermine();
const run = (context) => node.execute.call(context);

test('credentials send the key as Bearer token and test against /api/v1', () => {
	const credentials = new VkoTermineApi();
	assert.equal(credentials.name, 'vkoTermineApi');
	assert.equal(
		credentials.authenticate.properties.headers.Authorization,
		'=Bearer {{$credentials.apiKey}}',
	);
	assert.equal(
		credentials.properties.find((p) => p.name === 'baseUrl').default,
		'https://termine.vkoftersheim.de',
	);
	assert.equal(credentials.properties.find((p) => p.name === 'apiKey').typeOptions.password, true);
	assert.equal(credentials.test.request.url, '/venues');
});

test('every resource has the operations the API offers', () => {
	const operations = (resource) =>
		node.description.properties
			.find((p) => p.name === 'operation' && p.displayOptions.show.resource[0] === resource)
			.options.map((o) => o.value)
			.sort();
	assert.deepEqual(operations('event'), ['create', 'delete', 'get', 'getAll', 'update']);
	assert.deepEqual(operations('organizer'), ['create', 'delete', 'get', 'getAll', 'update']);
	assert.deepEqual(operations('venue'), ['create', 'delete', 'get', 'getAll', 'update']);
	assert.deepEqual(operations('report'), ['get', 'getAll']);
});

test('get many events: query, one item per event, limit', async () => {
	const context = fakeExecuteContext({
		parameters: {
			resource: 'event',
			operation: 'getAll',
			returnAll: false,
			limit: 2,
			filters: { from: '2027-06-01', status: 'final' },
		},
		responses: [
			{ statusCode: 200, body: { from: 'x', to: 'y', data: [{ id: 1 }, { id: 2 }, { id: 3 }] } },
		],
	});
	const [items] = await run(context);
	assert.deepEqual(
		items.map((item) => item.json.id),
		[1, 2],
	);
	assert.deepEqual(items[0].pairedItem, { item: 0 });
	const [request] = context.requests;
	assert.equal(request.credentialType, 'vkoTermineApi');
	assert.equal(request.method, 'GET');
	assert.equal(request.url, 'https://termine.example.org/api/v1/events');
	assert.deepEqual(request.qs, { from: '2027-05-31T22:00:00.000Z', status: 'final' });
	assert.equal(request.ignoreHttpStatusErrors, true);
});

test('get many organizers passes the active filter; return all ignores the limit', async () => {
	const context = fakeExecuteContext({
		parameters: {
			resource: 'organizer',
			operation: 'getAll',
			returnAll: true,
			filters: { active: false },
		},
		responses: [{ statusCode: 200, body: { data: [{ id: 1 }, { id: 2 }] } }],
	});
	const [items] = await run(context);
	assert.equal(items.length, 2);
	assert.deepEqual(context.requests[0].qs, { active: false });
});

test('create event posts the body', async () => {
	const context = fakeExecuteContext({
		parameters: {
			resource: 'event',
			operation: 'create',
			organizerId: 3,
			title: 'Sommerfest',
			startsAt: '2027-06-12T19:30:00',
			size: 'M',
			venueMode: 'other',
			otherVenue: 'Festplatz',
			additionalFields: {},
			confirmConflicts: false,
		},
		responses: [{ statusCode: 201, body: { id: 12, title: 'Sommerfest' } }],
	});
	const [items] = await run(context);
	assert.deepEqual(items[0].json, { id: 12, title: 'Sommerfest' });
	const [request] = context.requests;
	assert.equal(request.method, 'POST');
	assert.equal(request.url, 'https://termine.example.org/api/v1/events');
	assert.deepEqual(request.body, {
		organizerId: 3,
		title: 'Sommerfest',
		startsAt: '2027-06-12T17:30:00.000Z',
		size: 'M',
		otherVenue: 'Festplatz',
	});
});

const conflictResponse = {
	statusCode: 409,
	body: {
		error: {
			code: 'conflicts',
			message: 'Am selben Tag finden andere Termine statt.',
			conflicts: [
				{
					eventId: 9,
					title: 'Konzert',
					organizer: 'Musikverein',
					startsAt: '2027-06-12T17:00:00.000Z',
					venue: 'Kurpfalzhalle',
					severity: 'conflict',
				},
			],
		},
	},
};

test('a 409 with conflicts fails with the API message and the list of conflicts', async () => {
	const context = fakeExecuteContext({
		parameters: {
			resource: 'event',
			operation: 'update',
			eventId: 12,
			updateFields: { title: 'Neu' },
			confirmConflicts: false,
		},
		responses: [conflictResponse],
	});
	await assert.rejects(run(context), (error) => {
		assert.equal(error.name, 'NodeApiError');
		assert.equal(error.message, 'Am selben Tag finden andere Termine statt.');
		assert.equal(error.httpCode, '409');
		assert.match(error.description, /Konzert \(Musikverein, Kurpfalzhalle\)/);
		return true;
	});
	assert.equal(context.requests[0].method, 'PATCH');
	assert.equal(context.requests[0].url, 'https://termine.example.org/api/v1/events/12');
	assert.deepEqual(context.requests[0].body, { title: 'Neu' });
});

test('with "Continue On Fail" an error becomes an item and the next item still runs', async () => {
	const context = fakeExecuteContext({
		items: [{ json: {} }, { json: {} }],
		parameters: [
			{ resource: 'venue', operation: 'get', venueId: 99 },
			{ resource: 'venue', operation: 'get', venueId: 1 },
		],
		responses: [
			{
				statusCode: 404,
				body: { error: { code: 'not_found', message: 'Diesen Eintrag gibt es nicht.' } },
			},
			{ statusCode: 200, body: { id: 1, name: 'Kurpfalzhalle Oftersheim' } },
		],
		continueOnFail: true,
	});
	const [items] = await run(context);
	assert.deepEqual(items[0], {
		json: { error: 'Diesen Eintrag gibt es nicht.' },
		pairedItem: { item: 0 },
	});
	assert.deepEqual(items[1].json, { id: 1, name: 'Kurpfalzhalle Oftersheim' });
	assert.deepEqual(
		context.requests.map((r) => r.url),
		['https://termine.example.org/api/v1/venues/99', 'https://termine.example.org/api/v1/venues/1'],
	);
});

test('delete answers with the deleted id', async () => {
	const context = fakeExecuteContext({
		parameters: { resource: 'organizer', operation: 'delete', organizerId: 4 },
		responses: [{ statusCode: 204, body: '' }],
	});
	const [items] = await run(context);
	assert.deepEqual(items[0].json, { deleted: true, id: 4 });
	assert.equal(context.requests[0].method, 'DELETE');
});

test('invalid parameters fail as NodeOperationError without a request', async () => {
	const context = fakeExecuteContext({
		parameters: { resource: 'venue', operation: 'update', venueId: 1, updateFields: {} },
	});
	await assert.rejects(run(context), (error) => {
		assert.equal(error.name, 'NodeOperationError');
		assert.match(error.message, /at least one field/);
		return true;
	});
	assert.equal(context.requests.length, 0);
});

test('reports are read only', async () => {
	const context = fakeExecuteContext({
		parameters: { resource: 'report', operation: 'getAll', returnAll: true },
		responses: [{ statusCode: 200, body: { data: [{ id: 5, notifiesReporter: true }] } }],
	});
	const [items] = await run(context);
	assert.deepEqual(items[0].json, { id: 5, notifiesReporter: true });
	assert.equal(context.requests[0].url, 'https://termine.example.org/api/v1/reports');
});
