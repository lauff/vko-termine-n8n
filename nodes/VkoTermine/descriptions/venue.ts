import type { INodeProperties } from 'n8n-workflow';

import { idParameter, returnAllAndLimit } from './common';

const show = (operation: string[]) => ({ resource: ['venue'], operation });

const addressFields: INodeProperties[] = [
	{ displayName: 'City', name: 'city', type: 'string', default: '' },
	{
		displayName: 'Postal Code',
		name: 'postalCode',
		type: 'string',
		default: '',
		description: 'Five digits. Empty clears the value.',
	},
	{ displayName: 'Street', name: 'street', type: 'string', default: '' },
];

export const venueOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['venue'] } },
		options: [
			{ name: 'Create', value: 'create', description: 'Create a venue', action: 'Create a venue' },
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete a venue that no event uses',
				action: 'Delete a venue',
			},
			{ name: 'Get', value: 'get', description: 'Get a venue', action: 'Get a venue' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many venues',
				action: 'Get many venues',
			},
			{ name: 'Update', value: 'update', description: 'Update a venue', action: 'Update a venue' },
		],
		default: 'getAll',
	},
];

export const venueFields: INodeProperties[] = [
	idParameter('venue', ['get', 'delete', 'update'], 'venueId', 'Venue ID'),
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		description: 'Unique name, e.g. Kurpfalzhalle Oftersheim',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Short Name',
		name: 'shortName',
		type: 'string',
		required: true,
		default: '',
		description: 'Unique short name',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: addressFields,
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update']) },
		options: [
			...addressFields,
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			{ displayName: 'Short Name', name: 'shortName', type: 'string', default: '' },
		],
	},
	...returnAllAndLimit('venue'),
];
