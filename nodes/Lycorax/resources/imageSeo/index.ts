import type { INodeProperties } from 'n8n-workflow';

import { handleErrors, prepareRequest } from '../../shared/transport';

const showForAudit = { resource: ['imageSeo'], operation: ['auditPage'] };

export const imageSeoDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['imageSeo'] } },
		options: [
			{
				name: 'Audit Page',
				value: 'auditPage',
				action: 'Audit a page for image SEO',
				description:
					'Check every image on one page for alt text, size, format and loading issues, plus page SEO signals, with suggested alt text',
				routing: {
					request: { method: 'GET', ignoreHttpStatusErrors: true },
					send: { preSend: [prepareRequest('imageSeoAudit')] },
					output: { postReceive: [handleErrors] },
				},
			},
		],
		default: 'auditPage',
	},
	{
		displayName: 'Page URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://example.com/products/blue-shirt',
		description:
			'Public http(s) address of the page to audit. One page per call; the API honours robots.txt.',
		displayOptions: { show: showForAudit },
	},
	{
		displayName: 'Alt Text Language',
		name: 'lang',
		type: 'options',
		default: 'auto',
		description: 'Language of the suggested alt text',
		options: [
			{
				name: 'Auto-Detect',
				value: 'auto',
				description: "Use the page's own language when it can be detected",
			},
			{ name: 'Arabic', value: 'ar' },
			{ name: 'English', value: 'en' },
			{ name: 'French', value: 'fr' },
		],
		displayOptions: { show: showForAudit },
	},
];
