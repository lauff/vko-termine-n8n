import type { INodeProperties } from 'n8n-workflow';

/** "Return All" and "Limit" for a Get Many operation. The API has no paging; the node cuts the list. */
export function returnAllAndLimit(resource: string): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			displayOptions: { show: { resource: [resource], operation: ['getAll'] } },
			default: false,
			description: 'Whether to return all results or only up to a given limit',
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			displayOptions: { show: { resource: [resource], operation: ['getAll'], returnAll: [false] } },
			typeOptions: { minValue: 1 },
			default: 50,
			description: 'Max number of results to return',
		},
	];
}

export function idParameter(
	resource: string,
	operations: string[],
	name: string,
	displayName: string,
): INodeProperties {
	return {
		displayName,
		name,
		type: 'number',
		required: true,
		typeOptions: { minValue: 1, numberPrecision: 0 },
		default: 0,
		displayOptions: { show: { resource: [resource], operation: operations } },
	};
}
