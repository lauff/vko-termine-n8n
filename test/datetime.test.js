'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { toApiInstant } = require('../dist/nodes/VkoTermine/shared/datetime');

const BERLIN = 'Europe/Berlin';

test('reads wall-clock values in the workflow time zone (summer and winter time)', () => {
	assert.equal(toApiInstant('2027-06-12T19:30:00', BERLIN, 'Start'), '2027-06-12T17:30:00.000Z');
	assert.equal(toApiInstant('2027-01-15T19:30', BERLIN, 'Start'), '2027-01-15T18:30:00.000Z');
	assert.equal(toApiInstant('2027-06-12 08:05:30', 'UTC', 'Start'), '2027-06-12T08:05:30.000Z');
});

test('a date alone is the start of that day', () => {
	assert.equal(toApiInstant('2027-06-12', BERLIN, 'From'), '2027-06-11T22:00:00.000Z');
});

test('handles the change to and from summer time', () => {
	// 02:30 does not exist on 2027-03-28 in Berlin; it moves forward to 03:30 (like Luxon).
	assert.equal(toApiInstant('2027-03-28T02:30:00', BERLIN, 'Start'), '2027-03-28T01:30:00.000Z');
	assert.equal(toApiInstant('2027-03-28T03:00:00', BERLIN, 'Start'), '2027-03-28T01:00:00.000Z');
	assert.equal(toApiInstant('2027-10-31T12:00:00', BERLIN, 'Start'), '2027-10-31T11:00:00.000Z');
});

test('keeps the instant of values with an offset, Dates and DateTime objects', () => {
	assert.equal(
		toApiInstant('2027-06-12T19:30:00+02:00', 'UTC', 'Start'),
		'2027-06-12T17:30:00.000Z',
	);
	assert.equal(toApiInstant('2027-06-12T17:30:00Z', BERLIN, 'Start'), '2027-06-12T17:30:00.000Z');
	assert.equal(
		toApiInstant(new Date('2027-06-12T17:30:00Z'), BERLIN, 'Start'),
		'2027-06-12T17:30:00.000Z',
	);
	const luxonLike = { toISO: () => '2027-06-12T19:30:00.000+02:00' };
	assert.equal(toApiInstant(luxonLike, 'UTC', 'Start'), '2027-06-12T17:30:00.000Z');
});

test('rejects empty and invalid values', () => {
	assert.throws(() => toApiInstant('', BERLIN, 'Start'), /Start must be a date and time/);
	assert.throws(() => toApiInstant('2027-02-30T10:00', BERLIN, 'Start'), /not a valid date/);
	assert.throws(() => toApiInstant('next friday', BERLIN, 'Start'), /not a valid date and time/);
	assert.throws(() => toApiInstant(42, BERLIN, 'Start'), /must be a date and time/);
});
