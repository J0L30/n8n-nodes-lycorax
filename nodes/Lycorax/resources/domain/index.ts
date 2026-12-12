import type { INodeProperties } from 'n8n-workflow';

import { handleErrors, prepareRequest } from '../../shared/transport';

const brandOptions: INodeProperties[] = [
	{
		displayName: 'Brands to Protect',
		name: 'brands',
		type: 'string',
		default: '',
		placeholder: 'paypal, lycorax',
		description:
			'Brand names to test the domain against for look-alikes (typosquats, homoglyphs). Comma-separated, max 10.',
	},
	{
		displayName: 'Domains You Own',
		name: 'owned',
		type: 'string',
		default: '',
		placeholder: 'paypal.com, https://www.paypal.com/',
		description:
			'Your own domains or URLs, so they are never flagged as look-alikes of your brands. Comma-separated, max 10.',
	},
];

export const domainDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['domain'] } },
		options: [
			{
				name: 'Check',
				value: 'check',
				action: 'Check a domain',
				description:
					'Full reputation check of one domain: RDAP registration, DNS, SPF, DMARC, DNSSEC, HTTPS and an explained risk score',
				routing: {
					request: { method: 'GET', ignoreHttpStatusErrors: true },
					send: { preSend: [prepareRequest('domainCheck')] },
					output: { postReceive: [handleErrors] },
				},
			},
			{
				name: 'Bulk Check',
				value: 'bulkCheck',
				action: 'Check up to 10 domains',
				description: 'Lighter check (RDAP, MX, SPF, DMARC) of up to 10 domains in one call',
				routing: {
					request: { method: 'POST', ignoreHttpStatusErrors: true },
					send: { preSend: [prepareRequest('domainBulk')] },
					output: { postReceive: [handleErrors] },
				},
			},
			{
				name: 'Availability',
				value: 'availability',
				action: 'Check domain name availability',
				description: 'Check whether a name is registered across up to 10 TLDs, using RDAP',
				routing: {
					request: { method: 'GET', ignoreHttpStatusErrors: true },
					send: { preSend: [prepareRequest('domainAvailability')] },
					output: { postReceive: [handleErrors] },
				},
			},
		],
		default: 'check',
	},

	// Check
	{
		displayName: 'Domain',
		name: 'domain',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'example.com',
		description: 'Domain or URL to check. The host name is taken from a URL; IDNs are accepted.',
		displayOptions: { show: { resource: ['domain'], operation: ['check'] } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['domain'], operation: ['check', 'bulkCheck'] } },
		options: brandOptions,
	},

	// Bulk check
	{
		displayName: 'Domains',
		name: 'domains',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		placeholder: 'example.com, wikipedia.org',
		description:
			'Up to 10 domains, separated by commas or new lines. Duplicates are removed before the call.',
		displayOptions: { show: { resource: ['domain'], operation: ['bulkCheck'] } },
	},

	// Availability
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'lycorax',
		description: 'The name without extension: 1-63 letters, digits or hyphens',
		displayOptions: { show: { resource: ['domain'], operation: ['availability'] } },
	},
	{
		displayName: 'TLDs',
		name: 'tlds',
		type: 'string',
		default: 'com,net,org,io,app',
		placeholder: 'com,net,org,io,app',
		description:
			'Extensions to check, comma-separated, max 10. Leave empty for com, net, org, io and app.',
		hint: '"Not found in RDAP" means likely available. Always confirm at a registrar before you buy.',
		displayOptions: { show: { resource: ['domain'], operation: ['availability'] } },
	},
];
