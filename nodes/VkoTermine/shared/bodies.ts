import type { IDataObject } from 'n8n-workflow';

import { toApiInstant } from './datetime';

/**
 * Builds the JSON request bodies of the API from the node parameters. Pure
 * functions, so they can be tested without n8n.
 */

export interface PartnerEntry {
	organizerId?: number | string;
	role?: string;
}

export interface PartnersParameter {
	partner?: PartnerEntry[];
}

function positiveId(value: unknown, label: string): number {
	const id = typeof value === 'string' ? Number(value.trim()) : value;
	if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) {
		throw new Error(`${label} must be a positive whole number`);
	}
	return id;
}

export function partnersBody(value: PartnersParameter | undefined): IDataObject[] {
	return (value?.partner ?? []).map((entry, index) => ({
		organizerId: positiveId(entry.organizerId, `Further organizer ${index + 1}`),
		role: entry.role ?? 'coOrganizer',
	}));
}

export interface EventCreateParameters {
	organizerId: unknown;
	title: string;
	startsAt: unknown;
	size: string;
	venueMode: 'predefined' | 'other';
	venueId?: unknown;
	otherVenue?: string;
	additionalFields: IDataObject;
	confirmConflicts: boolean;
}

/** Body of POST /events. */
export function eventCreateBody(params: EventCreateParameters, timeZone: string): IDataObject {
	const body: IDataObject = {
		organizerId: positiveId(params.organizerId, 'Organizer'),
		title: params.title,
		startsAt: toApiInstant(params.startsAt, timeZone, 'Start'),
		size: params.size,
	};
	if (params.venueMode === 'other') body.otherVenue = params.otherVenue ?? '';
	else body.venueId = positiveId(params.venueId, 'Venue');

	const extra = params.additionalFields;
	if (extra.description !== undefined) body.description = extra.description;
	if (extra.url !== undefined) body.url = extra.url;
	if (extra.endsAt !== undefined && extra.endsAt !== '') {
		body.endsAt = toApiInstant(extra.endsAt, timeZone, 'End');
	}
	if (extra.status !== undefined) body.status = extra.status;
	if (extra.type !== undefined) body.type = extra.type;
	if (extra.partners !== undefined)
		body.partners = partnersBody(extra.partners as PartnersParameter);
	if (params.confirmConflicts) body.confirmConflicts = true;
	return body;
}

/** Body of PATCH /events/{id}: only the chosen fields. */
export function eventUpdateBody(
	fields: IDataObject,
	confirmConflicts: boolean,
	timeZone: string,
): IDataObject {
	const body: IDataObject = {};
	if (fields.organizerId !== undefined)
		body.organizerId = positiveId(fields.organizerId, 'Organizer');
	if (fields.title !== undefined) body.title = fields.title;
	if (fields.description !== undefined) body.description = fields.description;
	if (fields.url !== undefined) body.url = fields.url;
	if (fields.startsAt !== undefined)
		body.startsAt = toApiInstant(fields.startsAt, timeZone, 'Start');
	if (fields.noEndTime === true) body.endsAt = null;
	else if (fields.endsAt !== undefined && fields.endsAt !== '') {
		body.endsAt = toApiInstant(fields.endsAt, timeZone, 'End');
	}
	if (fields.venueId !== undefined) body.venueId = positiveId(fields.venueId, 'Venue');
	if (fields.otherVenue !== undefined) body.otherVenue = fields.otherVenue;
	if (fields.size !== undefined) body.size = fields.size;
	if (fields.status !== undefined) body.status = fields.status;
	if (fields.type !== undefined) body.type = fields.type;
	if (fields.partners !== undefined)
		body.partners = partnersBody(fields.partners as PartnersParameter);
	if (Object.keys(body).length === 0) {
		throw new Error('Choose at least one field to update');
	}
	if (confirmConflicts) body.confirmConflicts = true;
	return body;
}

/** Query string of GET /events. */
export function eventListQuery(filters: IDataObject, timeZone: string): IDataObject {
	const qs: IDataObject = {};
	if (filters.from) qs.from = toApiInstant(filters.from, timeZone, 'From');
	if (filters.to) qs.to = toApiInstant(filters.to, timeZone, 'To');
	if (filters.organizerId) qs.organizerId = positiveId(filters.organizerId, 'Organizer');
	if (filters.venueId) qs.venueId = positiveId(filters.venueId, 'Venue');
	if (filters.status) qs.status = filters.status;
	if (filters.type) qs.type = filters.type;
	return qs;
}

const ADDRESS_FIELDS = ['street', 'postalCode', 'city'] as const;

/** Body of POST /venues. Empty address fields are sent as null. */
export function venueCreateBody(name: string, shortName: string, extra: IDataObject): IDataObject {
	const body: IDataObject = { name, shortName };
	for (const field of ADDRESS_FIELDS) {
		if (extra[field] !== undefined) body[field] = extra[field] === '' ? null : extra[field];
	}
	return body;
}

/** Body of PATCH /venues/{id}. Empty address fields clear the value. */
export function venueUpdateBody(fields: IDataObject): IDataObject {
	const body: IDataObject = {};
	if (fields.name !== undefined) body.name = fields.name;
	if (fields.shortName !== undefined) body.shortName = fields.shortName;
	for (const field of ADDRESS_FIELDS) {
		if (fields[field] !== undefined) body[field] = fields[field] === '' ? null : fields[field];
	}
	if (Object.keys(body).length === 0) throw new Error('Choose at least one field to update');
	return body;
}

/** Body of PATCH /organizers/{id}. */
export function organizerUpdateBody(fields: IDataObject): IDataObject {
	const body: IDataObject = {};
	if (fields.shortName !== undefined) body.shortName = fields.shortName;
	if (fields.name !== undefined) body.name = fields.name;
	if (fields.active !== undefined) body.active = fields.active;
	if (Object.keys(body).length === 0) throw new Error('Choose at least one field to update');
	return body;
}
