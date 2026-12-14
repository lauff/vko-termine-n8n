import type { IDataObject, ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';

import { listData, vkoApiRequest } from '../shared/transport';

function byName(a: INodePropertyOptions, b: INodePropertyOptions): number {
	return a.name.localeCompare(b.name, 'de');
}

function organizerOptions(organizers: IDataObject[]): INodePropertyOptions[] {
	return organizers
		.map((organizer) => ({
			name: `${organizer.name as string} (${organizer.shortName as string})${
				organizer.active === false ? ' – inactive' : ''
			}`,
			value: organizer.id as number,
		}))
		.sort(byName);
}

/** All organizers, inactive ones marked (for filters and further organizers). */
export async function getOrganizers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	return organizerOptions(listData(await vkoApiRequest.call(this, 'GET', '/organizers')));
}

/** Active organizers only: events can only be assigned to them. */
export async function getActiveOrganizers(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	const body = await vkoApiRequest.call(this, 'GET', '/organizers', { qs: { active: true } });
	return organizerOptions(listData(body));
}

export async function getVenues(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	return listData(await vkoApiRequest.call(this, 'GET', '/venues'))
		.map((venue) => ({
			name: `${venue.name as string} (${venue.shortName as string})`,
			value: venue.id as number,
		}))
		.sort(byName);
}
