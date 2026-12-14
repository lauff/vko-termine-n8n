import type { INodeProperties } from 'n8n-workflow';

import { idParameter, returnAllAndLimit } from './common';

const show = (operation: string[]) => ({ resource: ['organizer'], operation });

const shortNameField: INodeProperties = {
	displayName: 'Short Name',
	name: 'shortName',
	type: 'string',
	default: '',
	description: 'Unique short name, at most 60 characters',
};

const nameField: INodeProperties = {
	displayName: 'Name',
	name: 'name',
	type: 'string',
	default: '',
	description: 'Full name, at most 200 characters',
};

const activeField: INodeProperties = {
	displayName: 'Active',
	name: 'active',
	type: 'boolean',
	default: true,
	description:
		'Whether the organizer is active. Inactive organizers keep their events but cannot add new ones.',
};

export const organizerOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['organizer'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Create an organizer (without email addresses)',
				action: 'Create an organizer',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete an organizer that has no events',
				action: 'Delete an organizer',
			},
			{ name: 'Get', value: 'get', description: 'Get an organizer', action: 'Get an organizer' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many organizers',
				action: 'Get many organizers',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Update or deactivate an organizer',
				action: 'Update an organizer',
			},
		],
		default: 'getAll',
	},
];

export const organizerFields: INodeProperties[] = [
	idParameter('organizer', ['get', 'delete', 'update'], 'organizerId', 'Organizer ID'),
	{ ...shortNameField, required: true, displayOptions: { show: show(['create']) } },
	{ ...nameField, required: true, displayOptions: { show: show(['create']) } },
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: [activeField],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update']) },
		options: [activeField, nameField, shortNameField],
	},
	...returnAllAndLimit('organizer'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Active',
				name: 'active',
				type: 'boolean',
				default: true,
				description: 'Whether to return only active (on) or only inactive (off) organizers',
			},
		],
	},
];
