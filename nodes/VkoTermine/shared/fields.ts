import type { INodePropertyOptions } from 'n8n-workflow';

/** Allowed values of the API, with the labels the app uses (src/lib/event-fields.ts in vko-termine). */

export const EVENT_SIZE_OPTIONS: INodePropertyOptions[] = [
	{ name: 'XS (About 10 People)', value: 'XS' },
	{ name: 'S (About 50 People)', value: 'S' },
	{ name: 'M (About 100 People)', value: 'M' },
	{ name: 'L (About 250 People)', value: 'L' },
	{ name: 'XL (About 500 People)', value: 'XL' },
	{ name: 'XXL (About 1,000 People)', value: 'XXL' },
	{ name: 'XXXL (About 3,000 People)', value: 'XXXL' },
];

export const EVENT_STATUS_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Final (Endgültig)', value: 'final' },
	{ name: 'Draft (Entwurf)', value: 'draft' },
];

export const EVENT_TYPE_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Public (Öffentlich)', value: 'public' },
	{ name: 'Internal (Intern)', value: 'internal' },
];

export const PARTNER_ROLE_OPTIONS: INodePropertyOptions[] = [
	{
		name: 'Co-Organizer (Mitveranstalter)',
		value: 'coOrganizer',
		description: 'Shown together with the organizer, also publicly',
	},
	{
		name: 'Participant (Teilnehmer)',
		value: 'participant',
		description: 'Only visible to signed-in users',
	},
];
