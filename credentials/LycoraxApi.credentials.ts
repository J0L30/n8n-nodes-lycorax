import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

import {
	DIRECT_DOMAIN_HOST,
	DIRECT_IMAGE_SEO_HOST,
	allowedHosts,
	isProvider,
} from '../nodes/Lycorax/shared/endpoints';

/**
 * One credential for both Lycorax APIs.
 *
 * Why a provider selector: a public user cannot get a direct Lycorax key, but
 * can get a free key on RapidAPI (covers every operation) or ApyHub (Image SEO
 * Audit + Domain Availability). The direct option is for keys issued by
 * Lycorax itself. Each provider uses its own header:
 *   RapidAPI  -> X-RapidAPI-Key (+ X-RapidAPI-Host)
 *   ApyHub    -> apy-token
 *   Direct    -> X-Lycorax-Gateway-Key (one key per API)
 *
 * Security: keys are password fields, sent only as headers, only over HTTPS,
 * and only to the Lycorax hosts of the chosen provider. Any other request
 * (for example this credential picked in an HTTP Request node pointing
 * elsewhere) is refused, so a key can never leak to a third-party host.
 */
export class LycoraxApi implements ICredentialType {
	name = 'lycoraxApi';

	displayName = 'Lycorax API';

	icon: Icon = {
		light: 'file:../nodes/Lycorax/lycorax.svg',
		dark: 'file:../nodes/Lycorax/lycorax.dark.svg',
	};

	documentationUrl = 'https://github.com/J0L30/n8n-nodes-lycorax#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Key Provider',
			name: 'provider',
			type: 'options',
			default: 'rapidapi',
			description: 'Where your API key comes from',
			options: [
				{
					name: 'RapidAPI (Recommended)',
					value: 'rapidapi',
					description: 'One key for every operation. Free plan available.',
				},
				{
					name: 'ApyHub',
					value: 'apyhub',
					description: 'Image SEO Audit and Domain Availability only',
				},
				{
					name: 'Lycorax Direct',
					value: 'direct',
					description: 'Gateway keys issued by Lycorax Technologies',
				},
			],
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Your RapidAPI application key (X-RapidAPI-Key). Subscribe to both Lycorax APIs on RapidAPI to use every operation.',
			displayOptions: { show: { provider: ['rapidapi'] } },
		},
		{
			displayName: 'API Key',
			name: 'apyToken',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description: 'Your ApyHub API token (apy-token)',
			displayOptions: { show: { provider: ['apyhub'] } },
		},
		{
			displayName: 'Image SEO Gateway Key',
			name: 'imageSeoApiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'X-Lycorax-Gateway-Key for the Image SEO API. Leave empty if you only use Domain operations.',
			displayOptions: { show: { provider: ['direct'] } },
		},
		{
			displayName: 'Domain Gateway Key',
			name: 'domainApiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'X-Lycorax-Gateway-Key for the Domain API. Leave empty if you only use Image SEO.',
			displayOptions: { show: { provider: ['direct'] } },
		},
	];

	async authenticate(
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const provider = credentials.provider;
		if (!isProvider(provider)) {
			throw new Error('Lycorax credential: choose a key provider.');
		}

		let target: URL;
		try {
			target = new URL(requestOptions.url, requestOptions.baseURL);
		} catch {
			throw new Error('Lycorax credential: the request URL is invalid.');
		}
		// Keys travel only over HTTPS and only to the Lycorax hosts of this provider.
		if (target.protocol !== 'https:' || !allowedHosts(provider).includes(target.hostname)) {
			throw new Error(
				`Lycorax credential refused to send a key to ${target.protocol}//${target.hostname}. It only works with the Lycorax API hosts of the chosen provider.`,
			);
		}

		const headers: Record<string, string> = {};
		if (provider === 'rapidapi') {
			headers['X-RapidAPI-Key'] = String(credentials.apiKey ?? '');
			headers['X-RapidAPI-Host'] = target.hostname;
		} else if (provider === 'apyhub') {
			headers['apy-token'] = String(credentials.apyToken ?? '');
		} else {
			const key =
				target.hostname === DIRECT_IMAGE_SEO_HOST
					? credentials.imageSeoApiKey
					: target.hostname === DIRECT_DOMAIN_HOST
						? credentials.domainApiKey
						: '';
			if (!key) {
				throw new Error(
					'Lycorax credential: no gateway key is set for this API. Add it in the credential.',
				);
			}
			headers['X-Lycorax-Gateway-Key'] = String(key);
		}

		return {
			...requestOptions,
			headers: { ...requestOptions.headers, ...headers },
		};
	}

	/**
	 * Uses one real, light call (availability of example.com) because the
	 * open /health routes do not check keys. On direct keys without a Domain
	 * key, it audits example.com instead. It counts as one call on your plan.
	 */
	test: ICredentialTestRequest = {
		request: {
			method: 'GET',
			baseURL:
				'={{ $credentials.provider === "apyhub" ? "https://api.eu.apyhub.com/freejosephe/check-domain-availability-across-tlds" : $credentials.provider === "direct" ? ($credentials.domainApiKey ? "https://lycorax-domain-api.j0l30.workers.dev" : "https://lycorax-image-seo-api.j0l30.workers.dev") : "https://domain-reputation-rdap-lookup-dns-and-dmarc-checker4.p.rapidapi.com" }}',
			url: '={{ $credentials.provider === "direct" && !$credentials.domainApiKey ? "/v1/image-seo/audit?url=https%3A%2F%2Fexample.com%2F" : "/v1/domain/availability?name=example&tlds=com" }}',
		},
	};
}
