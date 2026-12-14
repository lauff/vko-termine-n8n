import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

import { describeApiError } from './errors';

export const CREDENTIAL_TYPE = 'vkoTermineApi';

type Context = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

interface FullResponse {
	statusCode: number;
	body: unknown;
}

/** The API root (`<base URL>/api/v1`) from the credentials. */
export async function apiBaseUrl(this: Context): Promise<string> {
	const credentials = await this.getCredentials<{ baseUrl?: string }>(CREDENTIAL_TYPE);
	const baseUrl = String(credentials.baseUrl ?? '')
		.trim()
		.replace(/\/+$/, '');
	return `${baseUrl}/api/v1`;
}

/**
 * Sends a request to the VKO Termine API and returns the parsed JSON body
 * (undefined for 204). Error responses become a NodeApiError with the API's
 * message, field errors and conflicting events.
 */
export async function vkoApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	options: { qs?: IDataObject; body?: IDataObject; itemIndex?: number } = {},
): Promise<unknown> {
	const request: IHttpRequestOptions = {
		method,
		url: `${await apiBaseUrl.call(this)}${path}`,
		headers: { Accept: 'application/json' },
		json: true,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	};
	if (options.qs && Object.keys(options.qs).length > 0) request.qs = options.qs;
	if (options.body !== undefined) request.body = options.body;

	const response = (await this.helpers.httpRequestWithAuthentication.call(
		this,
		CREDENTIAL_TYPE,
		request,
	)) as FullResponse;

	if (response.statusCode >= 400) {
		const { message, description } = describeApiError(response.statusCode, response.body);
		const errorResponse = (
			typeof response.body === 'object' && response.body !== null ? response.body : {}
		) as JsonObject;
		throw new NodeApiError(this.getNode(), errorResponse, {
			message,
			description,
			httpCode: String(response.statusCode),
			itemIndex: options.itemIndex,
		});
	}
	if (response.statusCode === 204) return undefined;
	return response.body;
}

/** The `data` array of a list response. */
export function listData(body: unknown): IDataObject[] {
	const data = (body as { data?: unknown } | undefined)?.data;
	return Array.isArray(data) ? (data as IDataObject[]) : [];
}
