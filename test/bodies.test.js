'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
	eventCreateBody,
	eventListQuery,
	eventUpdateBody,
	organizerUpdateBody,
	venueCreateBody,
	venueUpdateBody,
} = require('../dist/nodes/VkoTermine/shared/bodies');

const BERLIN = 'Europe/Berlin';

test('event create body with a predefined venue sends only what is set', () => {
	const body = eventCreateBody(
		{
			organizerId: 3,
			title: 'Sommerfest',
			startsAt: '2027-06-12T19:30:00',
			size: 'L',
			venueMode: 'predefined',
			venueId: '7',
			additionalFields: {},
			confirmConflicts: false,
		},
		BERLIN,
	);
	assert.deepEqual(body, {
		organizerId: 3,
		title: 'Sommerfest',
		startsAt: '2027-06-12T17:30:00.000Z',
		size: 'L',
		venueId: 7,
	});
});

test('event create body with a free-text venue, additional fields and confirmed conflicts', () => {
	const body = eventCreateBody(
		{
			organizerId: 3,
			title: 'Vorstandssitzung',
			startsAt: '2027-06-12T19:30:00',
			size: 'XS',
			venueMode: 'other',
			otherVenue: 'Vereinsheim',
			additionalFields: {
				description: 'Jährliche Sitzung',
				url: 'https://example.org',
				endsAt: '2027-06-12T21:00:00',
				status: 'draft',
				type: 'internal',
				partners: {
					partner: [
						{ organizerId: 4, role: 'participant' },
						{ organizerId: '5', role: 'coOrganizer' },
					],
				},
			},
			confirmConflicts: true,
		},
		BERLIN,
	);
	assert.deepEqual(body, {
		organizerId: 3,
		title: 'Vorstandssitzung',
		startsAt: '2027-06-12T17:30:00.000Z',
		size: 'XS',
		otherVenue: 'Vereinsheim',
		description: 'Jährliche Sitzung',
		url: 'https://example.org',
		endsAt: '2027-06-12T19:00:00.000Z',
		status: 'draft',
		type: 'internal',
		partners: [
			{ organizerId: 4, role: 'participant' },
			{ organizerId: 5, role: 'coOrganizer' },
		],
		confirmConflicts: true,
	});
});

test('event create body rejects a missing organizer or venue', () => {
	const params = {
		organizerId: '',
		title: 'X',
		startsAt: '2027-06-12T19:30:00',
		size: 'M',
		venueMode: 'predefined',
		venueId: 2,
		additionalFields: {},
		confirmConflicts: false,
	};
	assert.throws(() => eventCreateBody(params, BERLIN), /Organizer must be a positive whole number/);
	assert.throws(
		() => eventCreateBody({ ...params, organizerId: 1, venueId: '' }, BERLIN),
		/Venue must be/,
	);
});

test('event update body sends only chosen fields; "No End Time" sends null', () => {
	assert.deepEqual(eventUpdateBody({ title: 'Neu', noEndTime: true }, false, BERLIN), {
		title: 'Neu',
		endsAt: null,
	});
	assert.deepEqual(eventUpdateBody({ startsAt: '2027-01-15T10:00:00', venueId: 2 }, true, BERLIN), {
		startsAt: '2027-01-15T09:00:00.000Z',
		venueId: 2,
		confirmConflicts: true,
	});
	assert.deepEqual(eventUpdateBody({ description: '', partners: {} }, false, BERLIN), {
		description: '',
		partners: [],
	});
	assert.throws(() => eventUpdateBody({}, true, BERLIN), /at least one field/);
});

test('event list query converts the period and skips empty filters', () => {
	assert.deepEqual(eventListQuery({}, BERLIN), {});
	assert.deepEqual(
		eventListQuery(
			{
				from: '2027-06-01',
				to: '2027-07-01T00:00:00',
				organizerId: 3,
				venueId: '',
				status: 'final',
				type: 'public',
			},
			BERLIN,
		),
		{
			from: '2027-05-31T22:00:00.000Z',
			to: '2027-06-30T22:00:00.000Z',
			organizerId: 3,
			status: 'final',
			type: 'public',
		},
	);
});

test('venue bodies send empty address fields as null', () => {
	assert.deepEqual(
		venueCreateBody('Kurpfalzhalle Oftersheim', 'Kurpfalzhalle', {
			street: '',
			postalCode: '68723',
		}),
		{
			name: 'Kurpfalzhalle Oftersheim',
			shortName: 'Kurpfalzhalle',
			street: null,
			postalCode: '68723',
		},
	);
	assert.deepEqual(venueUpdateBody({ city: '' }), { city: null });
	assert.throws(() => venueUpdateBody({}), /at least one field/);
});

test('organizer update body', () => {
	assert.deepEqual(organizerUpdateBody({ active: false }), { active: false });
	assert.throws(() => organizerUpdateBody({}), /at least one field/);
});
