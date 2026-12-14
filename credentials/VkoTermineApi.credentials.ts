import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class VkoTermineApi implements ICredentialType {
	name = 'vkoTermineApi';

	displayName = 'VKO Termine API';

	icon: Icon = { light: 'file:../icons/vkoTermine.svg', dark: 'file:../icons/vkoTermine.dark.svg' };

	documentationUrl = 'https://github.com/lauff/vko-termine-n8n?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://termine.vkoftersheim.de',
			required: true,
			placeholder: 'https://termine.vkoftersheim.de',
			description: 'Address of the VKO Termine app, without /api/v1',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'API key starting with vko_. Administrators create keys in the app under Verwaltung → API-Schlüssel.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}/api/v1',
			url: '/venues',
			method: 'GET',
		},
	};
}
