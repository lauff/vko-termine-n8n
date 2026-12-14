'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');

const { VkoTermineTrigger } = require('../dist/nodes/VkoTermineTrigger/VkoTermineTrigger.node');
const { normalizeEvents, wantsEvent } = require('../dist/nodes/VkoTermineTrigger/events');
const { signatureProblem } = require('../dist/nodes/VkoTermineTrigger/signature');
const { fakeExecuteContext } = require('./helpers');

const node = new VkoTermineTrigger();
const hooks = node.webhookMethods.default;
const WEBHOOK_URL = 'https://n8n.example.org/webhook/abc/webhook';
const SECRET = 'whsec_test';

/** IHookFunctions: the execute fake plus static data and the webhook URL. */
function fakeHookContext({ parameters, responses = [], staticData = {} }) {
	const context = fakeExecuteContext({ parameters, responses });
	context.staticData = staticData;
	context.getWorkflowStaticData = () => staticData;
	context.getNodeWebhookUrl = () => WEBHOOK_URL;
	context.getNodeParameter = (name, fallback) => (name in parameters ? parameters[name] : fallback);
	return context;
}

function sign(timestamp, body, secret = SECRET) {
	return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

/** IWebhookFunctions with a raw body, headers and a recording response object. */
function fakeWebhookContext({
	payload,
	parameters = {},
	headers,
	secret = SECRET,
	rawBody = true,
}) {
	const body = JSON.stringify(payload);
	const timestamp = String(Math.floor(Date.now() / 1000));
	const response = { statusCode: undefined, sent: undefined };
	response.status = (code) => {
		response.statusCode = code;
		return response;
	};
	response.json = (value) => {
		response.sent = value;
		return response;
	};
	return {
		response,
		getWorkflowStaticData: () => ({ webhookId: 7, secret }),
		getRequestObject: () => (rawBody ? { rawBody: Buffer.from(body) } : {}),
		getHeaderData: () =>
			headers ?? { 'x-vko-timestamp': timestamp, 'x-vko-signature': sign(timestamp, body) },
		getBodyData: () => payload,
		getResponseObject: () => response,
		getNodeParameter: (name, fallback) => (name in parameters ? parameters[name] : fallback),
		helpers: { returnJsonArray: (data) => [{ json: data }] },
	};
}

const payload = {
	id: '0b9c1a52-2a51-4c1d-9c1e-0d7a3f1e9a10',
	event: 'event.created',
	occurredAt: '2027-06-01T10:00:00.000Z',
	origin: 'app',
	data: { id: 12, title: 'Konzert' },
};

test('the trigger offers every webhook event of the API and uses the credential', () => {
	const events = node.description.properties.find((p) => p.name === 'events');
	assert.deepEqual(events.options.map((o) => o.value).sort(), [
		'*',
		'event.created',
		'event.deleted',
		'event.updated',
		'organizer.created',
		'organizer.deleted',
		'organizer.updated',
		'report.confirmed',
		'report.created',
		'report.rejected',
		'venue.created',
		'venue.deleted',
		'venue.updated',
	]);
	assert.deepEqual(node.description.inputs, []);
	assert.equal(node.description.credentials[0].name, 'vkoTermineApi');
	assert.equal(node.description.webhooks[0].httpMethod, 'POST');
});

test('normalizeEvents and wantsEvent', () => {
	assert.deepEqual(normalizeEvents(['venue.deleted', 'event.created', 'venue.deleted']), [
		'event.created',
		'venue.deleted',
	]);
	assert.deepEqual(normalizeEvents(['event.created', '*']), ['*']);
	assert.equal(wantsEvent(['*'], 'venue.created'), true);
	assert.equal(wantsEvent(['event.created'], 'venue.created'), false);
});

test('create registers the webhook URL and keeps id and secret', async () => {
	const context = fakeHookContext({
		parameters: { events: ['event.updated', 'event.created'] },
		responses: [
			{
				statusCode: 201,
				body: {
					id: 7,
					url: WEBHOOK_URL,
					events: ['event.created', 'event.updated'],
					secret: SECRET,
				},
			},
		],
	});
	assert.equal(await hooks.create.call(context), true);
	const [request] = context.requests;
	assert.equal(request.method, 'POST');
	assert.equal(request.url, 'https://termine.example.org/api/v1/webhooks');
	assert.deepEqual(request.body, { url: WEBHOOK_URL, events: ['event.created', 'event.updated'] });
	assert.deepEqual(context.staticData, { webhookId: 7, secret: SECRET });
});

test('checkExists: unknown, existing, gone and changed registrations', async () => {
	assert.equal(
		await hooks.checkExists.call(fakeHookContext({ parameters: { events: ['*'] } })),
		false,
	);

	const same = fakeHookContext({
		parameters: { events: ['*'] },
		staticData: { webhookId: 7, secret: SECRET },
		responses: [{ statusCode: 200, body: { id: 7, url: WEBHOOK_URL, events: ['*'] } }],
	});
	assert.equal(await hooks.checkExists.call(same), true);
	assert.equal(same.requests[0].url, 'https://termine.example.org/api/v1/webhooks/7');

	const gone = fakeHookContext({
		parameters: { events: ['*'] },
		staticData: { webhookId: 7, secret: SECRET },
		responses: [
			{
				statusCode: 404,
				body: { error: { code: 'not_found', message: 'Diesen Webhook gibt es nicht.' } },
			},
		],
	});
	assert.equal(await hooks.checkExists.call(gone), false);
	assert.deepEqual(gone.staticData, {});

	const changed = fakeHookContext({
		parameters: { events: ['venue.created'] },
		staticData: { webhookId: 7, secret: SECRET },
		responses: [
			{ statusCode: 200, body: { id: 7, url: WEBHOOK_URL, events: ['*'] } },
			{ statusCode: 204, body: undefined },
		],
	});
	assert.equal(await hooks.checkExists.call(changed), false);
	assert.equal(changed.requests[1].method, 'DELETE');
	assert.deepEqual(changed.staticData, {});
});

test('checkExists passes other API errors on', async () => {
	const context = fakeHookContext({
		parameters: { events: ['*'] },
		staticData: { webhookId: 7, secret: SECRET },
		responses: [
			{
				statusCode: 401,
				body: { error: { code: 'unauthorized', message: 'Der API-Schlüssel ist ungültig.' } },
			},
		],
	});
	await assert.rejects(hooks.checkExists.call(context), /Der API-Schlüssel ist ungültig/);
});

test('delete removes the registration, also when it is already gone', async () => {
	const context = fakeHookContext({
		parameters: {},
		staticData: { webhookId: 7, secret: SECRET },
		responses: [{ statusCode: 404, body: { error: { code: 'not_found', message: 'x' } } }],
	});
	assert.equal(await hooks.delete.call(context), true);
	assert.equal(context.requests[0].method, 'DELETE');
	assert.deepEqual(context.staticData, {});
});

test('a signed call starts the workflow with the payload', async () => {
	const context = fakeWebhookContext({ payload, parameters: { events: ['event.created'] } });
	const result = await node.webhook.call(context);
	assert.deepEqual(result, { workflowData: [[{ json: payload }]] });
	// Without the raw body the parsed body is serialised again.
	const parsed = fakeWebhookContext({ payload, parameters: { events: ['*'] }, rawBody: false });
	assert.deepEqual((await node.webhook.call(parsed)).workflowData, [[{ json: payload }]]);
});

test('calls with a wrong or missing signature are refused', async () => {
	const wrong = fakeWebhookContext({
		payload,
		parameters: { events: ['*'] },
		secret: 'whsec_other',
	});
	assert.deepEqual(await node.webhook.call(wrong), { noWebhookResponse: true });
	assert.equal(wrong.response.statusCode, 401);
	assert.deepEqual(wrong.response.sent, { error: 'The signature is invalid' });

	const missing = fakeWebhookContext({ payload, parameters: { events: ['*'] }, headers: {} });
	assert.deepEqual(await node.webhook.call(missing), { noWebhookResponse: true });
	assert.equal(missing.response.statusCode, 401);
});

test('signatureProblem checks the timestamp window', () => {
	const body = '{"a":1}';
	assert.equal(signatureProblem(SECRET, '1000', sign('1000', body), body, 1100), null);
	assert.equal(
		signatureProblem(SECRET, '1000', sign('1000', body), body, 1000 + 301),
		'The timestamp is too old',
	);
	assert.equal(
		signatureProblem(undefined, '1000', sign('1000', body), body, 1000),
		'The webhook has no secret; deactivate and activate the workflow again',
	);
	assert.equal(
		signatureProblem(SECRET, '1000', sign('1000', '{"a":2}'), body, 1000),
		'The signature is invalid',
	);
});

test('events that were not chosen and API changes (if ignored) do not start the workflow', async () => {
	const other = fakeWebhookContext({ payload, parameters: { events: ['venue.created'] } });
	assert.deepEqual(await node.webhook.call(other), {});

	const fromApi = { ...payload, origin: 'api:n8n' };
	const ignored = fakeWebhookContext({
		payload: fromApi,
		parameters: { events: ['*'], options: { ignoreApiChanges: true } },
	});
	assert.deepEqual(await node.webhook.call(ignored), {});
	const kept = fakeWebhookContext({ payload: fromApi, parameters: { events: ['*'] } });
	assert.deepEqual((await node.webhook.call(kept)).workflowData, [[{ json: fromApi }]]);
});
