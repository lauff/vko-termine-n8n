'use strict';

/**
 * A minimal stand-in for n8n's IExecuteFunctions: parameters per item,
 * credentials, and an HTTP helper that records requests and answers from a
 * queue of { statusCode, body } responses.
 */
function fakeExecuteContext({
	parameters,
	items = [{ json: {} }],
	responses = [],
	continueOnFail = false,
}) {
	const requests = [];
	const queue = [...responses];
	const node = {
		id: 'node',
		name: 'VKO Termine',
		type: 'n8n-nodes-vko-termine.vkoTermine',
		typeVersion: 1,
		position: [0, 0],
		parameters: {},
	};
	return {
		requests,
		getInputData: () => items,
		getNodeParameter(name, itemIndex, fallback) {
			const values = Array.isArray(parameters) ? parameters[itemIndex] : parameters;
			if (name in values) return values[name];
			if (fallback !== undefined) return fallback;
			throw new Error(`Missing parameter ${name}`);
		},
		getTimezone: () => 'Europe/Berlin',
		getNode: () => node,
		continueOnFail: () => continueOnFail,
		getCredentials: async () => ({ baseUrl: 'https://termine.example.org/', apiKey: 'vko_test' }),
		helpers: {
			async httpRequestWithAuthentication(credentialType, options) {
				requests.push({ credentialType, ...options });
				const next = queue.shift();
				if (!next) throw new Error('No response queued');
				return next;
			},
		},
	};
}

module.exports = { fakeExecuteContext };
