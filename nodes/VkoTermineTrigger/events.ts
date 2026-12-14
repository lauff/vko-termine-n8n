import type { INodePropertyOptions } from 'n8n-workflow';

/** Subscribes to every event, including ones the app adds later. */
export const ALL_EVENTS = '*';

/** The webhook events of the VKO Termine API (`POST /api/v1/webhooks`). */
export const WEBHOOK_EVENTS: INodePropertyOptions[] = [
	{ name: 'Any Change', value: ALL_EVENTS, description: 'Every event below, and any added later' },
	{
		name: 'Event Created',
		value: 'event.created',
		description: 'Also when a visitor report is confirmed',
	},
	{ name: 'Event Deleted', value: 'event.deleted' },
	{ name: 'Event Report Confirmed', value: 'report.confirmed' },
	{
		name: 'Event Report Created',
		value: 'report.created',
		description: 'A visitor reported a missing event',
	},
	{ name: 'Event Report Rejected', value: 'report.rejected' },
	{ name: 'Event Updated', value: 'event.updated' },
	{ name: 'Organizer Created', value: 'organizer.created' },
	{ name: 'Organizer Deleted', value: 'organizer.deleted' },
	{
		name: 'Organizer Updated',
		value: 'organizer.updated',
		description: 'Also activated or deactivated',
	},
	{ name: 'Venue Created', value: 'venue.created' },
	{ name: 'Venue Deleted', value: 'venue.deleted' },
	{ name: 'Venue Updated', value: 'venue.updated' },
];

/** The events to subscribe to: `*` alone if chosen, else the chosen ones sorted. */
export function normalizeEvents(events: string[]): string[] {
	if (events.includes(ALL_EVENTS)) return [ALL_EVENTS];
	return [...new Set(events)].sort();
}

/** Whether an incoming event is one of the chosen ones. */
export function wantsEvent(events: string[], event: unknown): boolean {
	return events.includes(ALL_EVENTS) || (typeof event === 'string' && events.includes(event));
}
