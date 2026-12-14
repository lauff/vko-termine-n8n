import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';

import {
	eventCreateBody,
	eventListQuery,
	eventUpdateBody,
	organizerUpdateBody,
	venueCreateBody,
	venueUpdateBody,
	type EventCreateParameters,
} from './shared/bodies';
import { listData, vkoApiRequest } from './shared/transport';

export type Resource = 'event' | 'organizer' | 'venue' | 'report';

const PATHS: Record<Resource, string> = {
	event: '/events',
	organizer: '/organizers',
	venue: '/venues',
	report: '/reports',
};

const ID_PARAMETERS: Record<Resource, string> = {
	event: 'eventId',
	organizer: 'organizerId',
	venue: 'venueId',
	report: 'reportId',
};

function limitList(this: IExecuteFunctions, items: IDataObject[], i: number): IDataObject[] {
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	if (returnAll) return items;
	const limit = this.getNodeParameter('limit', i, 50) as number;
	return items.slice(0, limit);
}

function eventCreateParameters(this: IExecuteFunctions, i: number): EventCreateParameters {
	const venueMode = this.getNodeParameter('venueMode', i) as 'predefined' | 'other';
	return {
		organizerId: this.getNodeParameter('organizerId', i),
		title: this.getNodeParameter('title', i) as string,
		startsAt: this.getNodeParameter('startsAt', i),
		size: this.getNodeParameter('size', i) as string,
		venueMode,
		venueId: venueMode === 'predefined' ? this.getNodeParameter('venueId', i) : undefined,
		otherVenue:
			venueMode === 'other' ? (this.getNodeParameter('otherVenue', i) as string) : undefined,
		additionalFields: this.getNodeParameter('additionalFields', i, {}) as IDataObject,
		confirmConflicts: this.getNodeParameter('confirmConflicts', i, false) as boolean,
	};
}

/**
 * Runs one operation for input item `i` and returns the resulting JSON
 * (one object or a list of objects).
 */
export async function runOperation(
	this: IExecuteFunctions,
	resource: Resource,
	operation: string,
	i: number,
): Promise<IDataObject | IDataObject[]> {
	const base = PATHS[resource];
	const itemPath = () => `${base}/${this.getNodeParameter(ID_PARAMETERS[resource], i) as number}`;
	const request = (
		method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
		path: string,
		options: { qs?: IDataObject; body?: IDataObject } = {},
	) => vkoApiRequest.call(this, method, path, { ...options, itemIndex: i });
	const timeZone = this.getTimezone();

	if (operation === 'get') return (await request('GET', itemPath())) as IDataObject;

	if (operation === 'getAll') {
		let qs: IDataObject = {};
		if (resource === 'event') {
			qs = eventListQuery(this.getNodeParameter('filters', i, {}) as IDataObject, timeZone);
		} else if (resource === 'organizer') {
			const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
			if (filters.active !== undefined) qs.active = filters.active;
		}
		return limitList.call(this, listData(await request('GET', base, { qs })), i);
	}

	if (resource === 'report')
		throw new Error(`Unsupported operation "${operation}" for event reports`);

	if (operation === 'delete') {
		const id = this.getNodeParameter(ID_PARAMETERS[resource], i) as number;
		await request('DELETE', itemPath());
		return { deleted: true, id };
	}

	if (operation === 'create') {
		let body: IDataObject;
		if (resource === 'event') {
			body = eventCreateBody(eventCreateParameters.call(this, i), timeZone);
		} else if (resource === 'organizer') {
			const extra = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
			body = {
				shortName: this.getNodeParameter('shortName', i) as string,
				name: this.getNodeParameter('name', i) as string,
				...(extra.active !== undefined ? { active: extra.active } : {}),
			};
		} else {
			body = venueCreateBody(
				this.getNodeParameter('name', i) as string,
				this.getNodeParameter('shortName', i) as string,
				this.getNodeParameter('additionalFields', i, {}) as IDataObject,
			);
		}
		return (await request('POST', base, { body })) as IDataObject;
	}

	if (operation === 'update') {
		const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
		let body: IDataObject;
		if (resource === 'event') {
			const confirmConflicts = this.getNodeParameter('confirmConflicts', i, false) as boolean;
			body = eventUpdateBody(fields, confirmConflicts, timeZone);
		} else if (resource === 'organizer') {
			body = organizerUpdateBody(fields);
		} else {
			body = venueUpdateBody(fields);
		}
		return (await request('PATCH', itemPath(), { body })) as IDataObject;
	}

	throw new Error(`Unsupported operation "${operation}"`);
}
