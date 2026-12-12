import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';

import { domainDescription } from './resources/domain';
import { imageSeoDescription } from './resources/imageSeo';

/**
 * Lycorax: image SEO audits and domain checks.
 *
 * Declarative node: every operation is a single HTTPS call. Each operation's
 * preSend validates the input and picks the gateway for the key provider set
 * in the credential; the credential adds the key header.
 */
export class Lycorax implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Lycorax',
		name: 'lycorax',
		icon: { light: 'file:lycorax.svg', dark: 'file:lycorax.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Audit image SEO of a web page and check domain reputation and availability',
		defaults: {
			name: 'Lycorax',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'lycoraxApi', required: true }],
		// The real base URL is chosen per operation and key provider in preSend.
		requestDefaults: {
			baseURL: 'https://lycorax-domain-api.j0l30.workers.dev',
			headers: {
				Accept: 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Image SEO',
						value: 'imageSeo',
					},
					{
						name: 'Domain',
						value: 'domain',
					},
				],
				default: 'imageSeo',
			},
			...imageSeoDescription,
			...domainDescription,
		],
	};
}
