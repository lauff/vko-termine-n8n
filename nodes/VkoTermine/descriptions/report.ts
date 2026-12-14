import type { INodeProperties } from 'n8n-workflow';

import { idParameter, returnAllAndLimit } from './common';

export const reportOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['report'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get an open event report',
				action: 'Get an event report',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the open event reports',
				action: 'Get many event reports',
			},
		],
		default: 'getAll',
	},
];

export const reportFields: INodeProperties[] = [
	idParameter('report', ['get'], 'reportId', 'Report ID'),
	...returnAllAndLimit('report'),
];
