/**
 * Converts the values of n8n date/time parameters into the ISO 8601 instants
 * the VKO Termine API expects. The date picker yields wall-clock strings
 * without an offset ("2027-06-12T19:30:00"); they are read in the workflow's
 * time zone. Values with an offset, Date objects and Luxon DateTimes (from
 * expressions) keep their instant.
 */

const OFFSET_PATTERN = /(Z|[+-]\d{2}:?\d{2})$/i;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE_TIME =
	/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?$/;

interface DateTimeLike {
	toISO: () => string | null;
}

function isDateTimeLike(value: unknown): value is DateTimeLike {
	return (
		typeof value === 'object' &&
		value !== null &&
		typeof (value as { toISO?: unknown }).toISO === 'function'
	);
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds. */
export function timeZoneOffset(instant: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	}).formatToParts(new Date(instant));
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((entry) => entry.type === type)?.value);
	const asUtc = Date.UTC(
		part('year'),
		part('month') - 1,
		part('day'),
		part('hour'),
		part('minute'),
		part('second'),
	);
	return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The instant of a wall-clock time in `timeZone`; a time in the spring-forward gap moves forward. */
export function zonedTimeToUtc(wallClockAsUtc: number, timeZone: string): number {
	const firstGuess = wallClockAsUtc - timeZoneOffset(wallClockAsUtc, timeZone);
	const offset = timeZoneOffset(firstGuess, timeZone);
	return wallClockAsUtc - offset;
}

/**
 * Converts a date/time parameter value into an ISO 8601 instant (UTC, "Z").
 * Throws an Error with a readable message for anything else.
 */
export function toApiInstant(value: unknown, timeZone: string, label: string): string {
	if (value instanceof Date) {
		if (Number.isNaN(value.getTime())) throw new Error(`${label} is not a valid date`);
		return value.toISOString();
	}
	if (isDateTimeLike(value)) {
		const iso = value.toISO();
		if (!iso) throw new Error(`${label} is not a valid date`);
		return toApiInstant(iso, timeZone, label);
	}
	if (typeof value !== 'string' || value.trim() === '') {
		throw new Error(`${label} must be a date and time`);
	}
	const text = value.trim();

	const local = LOCAL_DATE_TIME.exec(text) ?? DATE_ONLY.exec(text);
	if (local) {
		const [, year, month, day, hour = '0', minute = '0', second = '0', millis = '0'] = local;
		const wallClock = Date.UTC(
			Number(year),
			Number(month) - 1,
			Number(day),
			Number(hour),
			Number(minute),
			Number(second),
			Number(millis.padEnd(3, '0')),
		);
		const check = new Date(wallClock);
		if (check.getUTCMonth() !== Number(month) - 1 || check.getUTCDate() !== Number(day)) {
			throw new Error(`${label} is not a valid date: ${text}`);
		}
		return new Date(zonedTimeToUtc(wallClock, timeZone)).toISOString();
	}

	if (OFFSET_PATTERN.test(text)) {
		const date = new Date(text);
		if (!Number.isNaN(date.getTime())) return date.toISOString();
	}
	throw new Error(`${label} is not a valid date and time: ${text}`);
}
