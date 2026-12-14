import type { INodeProperties } from 'n8n-workflow';

import {
	EVENT_SIZE_OPTIONS,
	EVENT_STATUS_OPTIONS,
	EVENT_TYPE_OPTIONS,
	PARTNER_ROLE_OPTIONS,
} from '../shared/fields';
import { idParameter, returnAllAndLimit } from './common';

const show = (operation: string[]) => ({ resource: ['event'], operation });

const partnersField: INodeProperties = {
	displayName: 'Further Organizers',
	name: 'partners',
	type: 'fixedCollection',
	typeOptions: { multipleValues: true },
	placeholder: 'Add Further Organizer',
	default: {},
	description:
		'Co-organizers and participants (weitere Veranstalter). On update, the list replaces the current one.',
	options: [
		{
			displayName: 'Further Organizer',
			name: 'partner',
			values: [
				{
					displayName: 'Organizer Name or ID',
					name: 'organizerId',
					type: 'options',
					description:
						'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					typeOptions: { loadOptionsMethod: 'getOrganizers' },
					default: '',
				},
				{
					displayName: 'Role',
					name: 'role',
					type: 'options',
					options: PARTNER_ROLE_OPTIONS,
					default: 'coOrganizer',
				},
			],
		},
	],
};

const descriptionField: INodeProperties = {
	displayName: 'Description',
	name: 'description',
	type: 'string',
	typeOptions: { rows: 4 },
	default: '',
	description: 'At most 2,000 characters. Empty clears the description.',
};

const urlField: INodeProperties = {
	displayName: 'Link',
	name: 'url',
	type: 'string',
	default: '',
	placeholder: 'https://example.org/event',
	description: 'Link to a page about the event (http or https). Empty removes the link.',
};

const endsAtField: INodeProperties = {
	displayName: 'End',
	name: 'endsAt',
	type: 'dateTime',
	default: '',
	description:
		'End of the event, at most 14 days after the start. Values without an offset use the workflow time zone. Without an end, the event has no end time.',
};

const statusField: INodeProperties = {
	displayName: 'Status',
	name: 'status',
	type: 'options',
	options: EVENT_STATUS_OPTIONS,
	default: 'final',
};

const typeField: INodeProperties = {
	displayName: 'Type',
	name: 'type',
	type: 'options',
	options: EVENT_TYPE_OPTIONS,
	default: 'public',
	description: 'Internal events never send or receive conflict emails',
};

export const eventOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['event'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Create an event',
				action: 'Create an event',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete an event',
				action: 'Delete an event',
			},
			{ name: 'Get', value: 'get', description: 'Get an event', action: 'Get an event' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the events of a period',
				action: 'Get many events',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Update an event',
				action: 'Update an event',
			},
		],
		default: 'getAll',
	},
];

export const eventFields: INodeProperties[] = [
	idParameter('event', ['get', 'delete', 'update'], 'eventId', 'Event ID'),

	// ----- create -----
	{
		displayName: 'Organizer Name or ID',
		name: 'organizerId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getActiveOrganizers' },
		required: true,
		default: '',
		description:
			'The organizer (Veranstalter) of the event. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		description: 'At most 200 characters',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Start',
		name: 'startsAt',
		type: 'dateTime',
		required: true,
		default: '',
		description: 'Values without an offset use the workflow time zone',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Size',
		name: 'size',
		type: 'options',
		options: EVENT_SIZE_OPTIONS,
		required: true,
		default: 'M',
		description: 'Expected number of attendees',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Venue',
		name: 'venueMode',
		type: 'options',
		options: [
			{ name: 'Predefined Venue', value: 'predefined' },
			{ name: 'Other Venue (Free Text)', value: 'other' },
		],
		default: 'predefined',
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Venue Name or ID',
		name: 'venueId',
		type: 'options',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		typeOptions: { loadOptionsMethod: 'getVenues' },
		required: true,
		default: '',
		displayOptions: { show: { ...show(['create']), venueMode: ['predefined'] } },
	},
	{
		displayName: 'Other Venue',
		name: 'otherVenue',
		type: 'string',
		required: true,
		default: '',
		description: 'Free-text venue (Sonstiger Ort), at most 200 characters',
		displayOptions: { show: { ...show(['create']), venueMode: ['other'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: [descriptionField, endsAtField, partnersField, urlField, statusField, typeField],
	},

	// ----- update -----
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update']) },
		options: [
			descriptionField,
			endsAtField,
			partnersField,
			urlField,
			{
				displayName: 'No End Time',
				name: 'noEndTime',
				type: 'boolean',
				default: true,
				description: 'Whether to remove the end time, so that only the start is shown',
			},
			{
				displayName: 'Organizer Name or ID',
				name: 'organizerId',
				type: 'options',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				typeOptions: { loadOptionsMethod: 'getActiveOrganizers' },
				default: '',
			},
			{
				displayName: 'Other Venue',
				name: 'otherVenue',
				type: 'string',
				default: '',
				description: 'Free-text venue; replaces a predefined venue',
			},
			{
				displayName: 'Size',
				name: 'size',
				type: 'options',
				options: EVENT_SIZE_OPTIONS,
				default: 'M',
			},
			{
				displayName: 'Start',
				name: 'startsAt',
				type: 'dateTime',
				default: '',
				description: 'Values without an offset use the workflow time zone',
			},
			statusField,
			{ displayName: 'Title', name: 'title', type: 'string', default: '' },
			typeField,
			{
				displayName: 'Venue Name or ID',
				name: 'venueId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getVenues' },
				default: '',
				description:
					'Predefined venue; replaces a free-text venue. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},

	// ----- create and update -----
	{
		displayName: 'Confirm Conflicts',
		name: 'confirmConflicts',
		type: 'boolean',
		default: false,
		description:
			'Whether to save the event even if other organizers have events on the same day. Without it, such an event is not saved and the node fails with the list of conflicts. With it, the affected organizers are notified by email, as in the app.',
		displayOptions: { show: show(['create', 'update']) },
	},

	// ----- get many -----
	...returnAllAndLimit('event'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'From',
				name: 'from',
				type: 'dateTime',
				default: '',
				description:
					'Start of the period (default: today). Events that touch the period are returned.',
			},
			{
				displayName: 'Organizer Name or ID',
				name: 'organizerId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getOrganizers' },
				default: '',
				description:
					'Only events of this organizer, also as co-organizer or participant. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: EVENT_STATUS_OPTIONS,
				default: 'final',
			},
			{
				displayName: 'To',
				name: 'to',
				type: 'dateTime',
				default: '',
				description:
					'End of the period, exclusive (default: one year after From; at most about 3 years)',
			},
			{
				displayName: 'Type',
				name: 'type',
				type: 'options',
				options: EVENT_TYPE_OPTIONS,
				default: 'public',
			},
			{
				displayName: 'Venue Name or ID',
				name: 'venueId',
				type: 'options',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				typeOptions: { loadOptionsMethod: 'getVenues' },
				default: '',
			},
		],
	},
];
