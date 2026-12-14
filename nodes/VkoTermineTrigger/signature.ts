import { createHmac, timingSafeEqual } from 'node:crypto';

/** How far the X-VKO-Timestamp of a call may differ from now. */
export const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

/** `sha256=<hex>`: the signature VKO Termine sends for `body` at `timestamp` (Unix seconds). */
export function webhookSignature(secret: string, timestamp: string, body: string): string {
	return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`, 'utf8').digest('hex')}`;
}

/**
 * Why a call is refused, or null when its signature is valid and recent.
 * `nowSeconds` is the current Unix time.
 */
export function signatureProblem(
	secret: string | undefined,
	timestamp: string | undefined,
	signature: string | undefined,
	body: string,
	nowSeconds: number,
): string | null {
	if (!secret) return 'The webhook has no secret; deactivate and activate the workflow again';
	if (!timestamp || !/^\d+$/.test(timestamp) || !signature) return 'Signature headers are missing';
	if (Math.abs(nowSeconds - Number(timestamp)) > SIGNATURE_TOLERANCE_SECONDS)
		return 'The timestamp is too old';
	const expected = Buffer.from(webhookSignature(secret, timestamp, body));
	const actual = Buffer.from(signature);
	if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
		return 'The signature is invalid';
	return null;
}
