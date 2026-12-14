'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { describeApiError } = require('../dist/nodes/VkoTermine/shared/errors');

test('keeps the API message and lists field errors', () => {
	const details = describeApiError(400, {
		error: {
			code: 'invalid',
			message: 'Bitte prüfen Sie die Angaben.',
			fields: { size: 'size fehlt.' },
		},
	});
	assert.equal(details.message, 'Bitte prüfen Sie die Angaben.');
	assert.equal(details.description, 'size: size fehlt.');
});

test('lists conflicting events and how to confirm them', () => {
	const details = describeApiError(409, {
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
					reason: 'same_venue',
					severity: 'conflict',
				},
				{
					eventId: 10,
					title: 'Sitzung',
					organizer: 'TV',
					startsAt: '2027-06-12T08:00:00.000Z',
					venue: 'Vereinsheim',
					severity: 'notice',
				},
			],
		},
	});
	assert.equal(details.message, 'Am selben Tag finden andere Termine statt.');
	assert.match(details.description, /Konzert \(Musikverein, Kurpfalzhalle\)/);
	assert.match(details.description, /12\.06\.2027, 19:00 Uhr/);
	assert.match(details.description, /Sitzung \(TV, Vereinsheim\) \(notice only\)/);
	assert.match(details.description, /Confirm Conflicts/);
});

test('falls back to a generic message without a JSON error body', () => {
	assert.equal(describeApiError(404, 'Not Found').message, 'The resource was not found');
	assert.equal(describeApiError(502, undefined).message, 'The API answered with status 502');
	assert.equal(describeApiError(400, '{"error":{"message":"Ungültig"}}').message, 'Ungültig');
});
