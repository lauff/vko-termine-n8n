import type {
	IDataObject,
	IHookFunctions,
	INode,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { vkoApiRequest } from '../VkoTermine/shared/transport';
import { ALL_EVENTS, normalizeEvents, wantsEvent, WEBHOOK_EVENTS } from './events';
import { signatureProblem } from './signature';

interface WebhookStaticData extends IDataObject {
	webhookId?: number;
	secret?: string;
}

interface ApiWebhook {
	id: number;
	url: string;
	events: string[];
	secret?: string;
}

function header(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}

/** Keeps API errors (they carry the API's message); wraps everything else. */
function asNodeError(node: INode, error: unknown): NodeApiError | NodeOperationError {
	if (error instanceof NodeApiError || error instanceof NodeOperationError) return error;
	return new NodeOperationError(node, error as Error);
}

function isNotFound(error: unknown): boolean {
	return error instanceof NodeApiError && error.httpCode === '404';
}

function chosenEvents(context: IHookFunctions | IWebhookFunctions): string[] {
	return normalizeEvents(context.getNodeParameter('events', []) as string[]);
}

/**
 * Starts a workflow when something changes in VKO Termine. On activation the
 * node registers its webhook URL with the API (`POST /api/v1/webhooks`) and
 * keeps the returned signing secret in the workflow's static data; on
 * deactivation it deletes the registration. Each call is checked against the
 * signature (`X-VKO-Signature`, HMAC-SHA256 of `<timestamp>.<body>`).
 */
export class VkoTermineTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'VKO Termine Trigger',
		name: 'vkoTermineTrigger',
		icon: {
			light: 'file:../../icons/vkoTermine.svg',
			dark: 'file:../../icons/vkoTermine.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description:
			'Starts the workflow when events, event reports, organizers or venues change in VKO Termine (Oftersheim)',
		defaults: { name: 'VKO Termine Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'vkoTermineApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: WEBHOOK_EVENTS,
				default: ['event.created', 'event.updated', 'event.deleted'],
				description: 'The changes that start the workflow',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Ignore Changes Made Through the API',
						name: 'ignoreApiChanges',
						type: 'boolean',
						default: false,
						description:
							'Whether to skip changes made with an API key (origin "api:…"), for example by this or another workflow, to avoid loops',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as WebhookStaticData;
				if (staticData.webhookId === undefined) return false;
				let existing: ApiWebhook;
				try {
					existing = (await vkoApiRequest.call(
						this,
						'GET',
						`/webhooks/${staticData.webhookId}`,
					)) as ApiWebhook;
				} catch (error) {
					if (!isNotFound(error)) throw asNodeError(this.getNode(), error);
					delete staticData.webhookId;
					delete staticData.secret;
					return false;
				}
				const sameEvents =
					JSON.stringify(normalizeEvents(existing.events ?? [])) ===
					JSON.stringify(chosenEvents(this));
				if (existing.url === this.getNodeWebhookUrl('default') && sameEvents && staticData.secret)
					return true;
				// Registered for another URL or other events: replace it.
				try {
					await vkoApiRequest.call(this, 'DELETE', `/webhooks/${staticData.webhookId}`);
				} catch (error) {
					if (!isNotFound(error)) throw asNodeError(this.getNode(), error);
				}
				delete staticData.webhookId;
				delete staticData.secret;
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as WebhookStaticData;
				const created = (await vkoApiRequest.call(this, 'POST', '/webhooks', {
					body: { url: this.getNodeWebhookUrl('default'), events: chosenEvents(this) },
				})) as ApiWebhook;
				staticData.webhookId = created.id;
				staticData.secret = created.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as WebhookStaticData;
				if (staticData.webhookId !== undefined) {
					try {
						await vkoApiRequest.call(this, 'DELETE', `/webhooks/${staticData.webhookId}`);
					} catch (error) {
						if (!isNotFound(error)) return false;
					}
				}
				delete staticData.webhookId;
				delete staticData.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const staticData = this.getWorkflowStaticData('node') as WebhookStaticData;
		const request = this.getRequestObject() as unknown as { rawBody?: Buffer };
		const headers = this.getHeaderData();
		const payload = this.getBodyData();
		const body = request.rawBody ? request.rawBody.toString('utf8') : JSON.stringify(payload);

		const problem = signatureProblem(
			staticData.secret,
			header(headers['x-vko-timestamp']),
			header(headers['x-vko-signature']),
			body,
			Math.floor(Date.now() / 1000),
		);
		if (problem) {
			const response = this.getResponseObject();
			response.status(401).json({ error: problem });
			return { noWebhookResponse: true };
		}

		const events = this.getNodeParameter('events', [ALL_EVENTS]) as string[];
		const options = this.getNodeParameter('options', {}) as { ignoreApiChanges?: boolean };
		if (!wantsEvent(events, payload.event)) return {};
		if (options.ignoreApiChanges && String(payload.origin ?? '').startsWith('api:')) return {};

		return { workflowData: [this.helpers.returnJsonArray(payload)] };
	}
}
