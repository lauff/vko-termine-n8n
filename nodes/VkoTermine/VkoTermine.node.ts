import type {
	IDataObject,
	IExecuteFunctions,
	INode,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	eventFields,
	eventOperations,
	organizerFields,
	organizerOperations,
	reportFields,
	reportOperations,
	venueFields,
	venueOperations,
} from './descriptions';
import { getActiveOrganizers, getOrganizers, getVenues } from './methods/loadOptions';
import { runOperation, type Resource } from './operations';

/** Keeps errors that already carry n8n context (API errors); wraps everything else. */
function asNodeError(
	node: INode,
	error: unknown,
	itemIndex: number,
): NodeApiError | NodeOperationError {
	if (error instanceof NodeApiError || error instanceof NodeOperationError) return error;
	return new NodeOperationError(node, error as Error, { itemIndex });
}

/**
 * Programmatic rather than declarative: date/time parameters are converted
 * from the workflow time zone into instants, partial updates send only the
 * chosen fields, and API errors (German messages, field errors, the list of
 * same-day conflicts for 409) are turned into readable n8n errors.
 */
export class VkoTermine implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'VKO Termine',
		name: 'vkoTermine',
		icon: {
			light: 'file:../../icons/vkoTermine.svg',
			dark: 'file:../../icons/vkoTermine.dark.svg',
		},
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Read and change events, organizers and venues of VKO Termine (Oftersheim)',
		defaults: { name: 'VKO Termine' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'vkoTermineApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Event', value: 'event', description: 'Termine' },
					{ name: 'Event Report', value: 'report', description: 'Terminmeldungen (read only)' },
					{ name: 'Organizer', value: 'organizer', description: 'Veranstalter' },
					{ name: 'Venue', value: 'venue', description: 'Orte' },
				],
				default: 'event',
			},
			...eventOperations,
			...eventFields,
			...organizerOperations,
			...organizerFields,
			...venueOperations,
			...venueFields,
			...reportOperations,
			...reportFields,
		],
	};

	methods = {
		loadOptions: { getActiveOrganizers, getOrganizers, getVenues },
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as Resource;
				const operation = this.getNodeParameter('operation', i) as string;
				const result = await runOperation.call(this, resource, operation, i);
				const results: IDataObject[] = Array.isArray(result) ? result : [result];
				for (const json of results) returnData.push({ json, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw asNodeError(this.getNode(), error, i);
			}
		}

		return [returnData];
	}
}
