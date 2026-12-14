import type { IDataObject } from 'n8n-workflow';

/** A same-day event of another organizer, as the API reports it with status 409. */
export interface ApiConflict {
	eventId?: number;
	title?: string;
	organizer?: string;
	startsAt?: string;
	endsAt?: string | null;
	venue?: string;
	reason?: string;
	severity?: string;
}

export interface ApiErrorBody {
	code?: string;
	message?: string;
	fields?: Record<string, string>;
	conflicts?: ApiConflict[];
}

export interface ApiErrorDetails {
	message: string;
	description?: string;
}

const STATUS_MESSAGES: Record<number, string> = {
	400: 'The request is invalid',
	401: 'The API key is missing, invalid, expired or deleted',
	403: 'The API key may only read, or the change is not allowed',
	404: 'The resource was not found',
	409: 'The request conflicts with existing data',
};

const BERLIN_FORMAT = new Intl.DateTimeFormat('de-DE', {
	timeZone: 'Europe/Berlin',
	dateStyle: 'medium',
	timeStyle: 'short',
});

function formatInstant(value: string | undefined): string {
	if (!value) return '';
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : `${BERLIN_FORMAT.format(date)} Uhr`;
}

/** The `error` object of an API error response, if the body has one. */
export function apiErrorBody(body: unknown): ApiErrorBody | undefined {
	if (typeof body === 'string') {
		try {
			return apiErrorBody(JSON.parse(body));
		} catch {
			return undefined;
		}
	}
	if (typeof body !== 'object' || body === null) return undefined;
	const error = (body as IDataObject).error;
	if (typeof error !== 'object' || error === null || Array.isArray(error)) return undefined;
	return error as ApiErrorBody;
}

function conflictLine(conflict: ApiConflict): string {
	const where = [conflict.organizer, conflict.venue].filter(Boolean).join(', ');
	const kind = conflict.severity === 'notice' ? ' (notice only)' : '';
	return `- ${formatInstant(conflict.startsAt)}: ${conflict.title ?? `#${conflict.eventId}`}${
		where ? ` (${where})` : ''
	}${kind}`;
}

/**
 * Turns an API error response into the message and description shown in
 * n8n. The API's own message (German) is kept; field errors and conflicting
 * events are listed in the description.
 */
export function describeApiError(statusCode: number, body: unknown): ApiErrorDetails {
	const error = apiErrorBody(body);
	const message =
		error?.message ?? STATUS_MESSAGES[statusCode] ?? `The API answered with status ${statusCode}`;
	const lines: string[] = [];

	if (error?.fields && Object.keys(error.fields).length > 0) {
		for (const [field, text] of Object.entries(error.fields)) lines.push(`${field}: ${text}`);
	}
	if (error?.code === 'conflicts' && Array.isArray(error.conflicts)) {
		lines.push('Events of other organizers on the same day:');
		for (const conflict of error.conflicts) lines.push(conflictLine(conflict));
		lines.push(
			'Turn on "Confirm Conflicts" to save the event anyway; the affected organizers are then notified by email.',
		);
	}
	if (statusCode === 401 && !error) lines.push(STATUS_MESSAGES[401]);

	return { message, description: lines.length > 0 ? lines.join('\n') : undefined };
}
