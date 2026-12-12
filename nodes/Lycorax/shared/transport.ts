import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
	type PostReceiveAction,
	type PreSendAction,
} from 'n8n-workflow';

import {
	BASE_URLS,
	ENDPOINT_PATH,
	PROVIDER_LABELS,
	isProvider,
	type Endpoint,
	type Provider,
} from './endpoints';
import {
	type Fail,
	validateBrands,
	validateDomain,
	validateDomainList,
	validateName,
	validateOwned,
	validatePageUrl,
	validateTlds,
} from './validation';

const REQUEST_TIMEOUT_MS = 60_000;

async function getProvider(ctx: IExecuteSingleFunctions): Promise<Provider> {
	const credentials = await ctx.getCredentials('lycoraxApi');
	const provider = credentials.provider;
	if (!isProvider(provider)) {
		throw new NodeOperationError(
			ctx.getNode(),
			'Unknown key provider in the Lycorax credential. Open the credential and pick RapidAPI, ApyHub or Lycorax Direct.',
		);
	}
	return provider;
}

/** Turns the parameters of one operation into a validated query string or body. */
function buildRequest(
	ctx: IExecuteSingleFunctions,
	endpoint: Endpoint,
): Partial<IHttpRequestOptions> {
	const param = (name: string, fallback: unknown = '') => ctx.getNodeParameter(name, fallback);
	const fail: Fail = (message) => {
		throw new NodeOperationError(ctx.getNode(), message, { itemIndex: ctx.getItemIndex() });
	};

	switch (endpoint) {
		case 'imageSeoAudit': {
			const qs: IDataObject = { url: validatePageUrl(param('url'), fail) };
			const lang = String(param('lang', 'auto'));
			if (lang && lang !== 'auto') qs.lang = lang;
			return { method: 'GET', qs };
		}
		case 'domainCheck': {
			const options = param('options', {}) as IDataObject;
			const qs: IDataObject = { domain: validateDomain(param('domain'), fail) };
			const brands = validateBrands(options.brands, fail);
			const owned = validateOwned(options.owned, fail);
			if (brands.length) qs.brands = brands.join(',');
			if (owned.length) qs.owned = owned.join(',');
			return { method: 'GET', qs };
		}
		case 'domainBulk': {
			const options = param('options', {}) as IDataObject;
			const body: IDataObject = { domains: validateDomainList(param('domains'), fail) };
			const brands = validateBrands(options.brands, fail);
			const owned = validateOwned(options.owned, fail);
			if (brands.length) body.brands = brands;
			if (owned.length) body.owned = owned;
			return { method: 'POST', body };
		}
		case 'domainAvailability': {
			const qs: IDataObject = { name: validateName(param('name'), fail) };
			const tlds = validateTlds(param('tlds'), fail);
			if (tlds.length) qs.tlds = tlds.join(',');
			return { method: 'GET', qs };
		}
	}
}

/**
 * preSend for one operation: validates the input, then points the request at
 * the right gateway for the chosen key provider. The key itself is added later
 * by the credential, never here.
 */
export function prepareRequest(endpoint: Endpoint): PreSendAction {
	return async function (this: IExecuteSingleFunctions, requestOptions: IHttpRequestOptions) {
		const provider = await getProvider(this);
		const baseURL = BASE_URLS[provider][endpoint];
		if (!baseURL) {
			throw new NodeOperationError(
				this.getNode(),
				`This operation is not offered through ${PROVIDER_LABELS[provider]}.`,
				{
					description:
						'On ApyHub, Lycorax lists Image SEO Audit and Domain Availability only. Use a RapidAPI key for Domain Check and Bulk Check.',
					itemIndex: this.getItemIndex(),
				},
			);
		}

		const built = buildRequest(this, endpoint);

		return {
			...requestOptions,
			...built,
			baseURL,
			url: ENDPOINT_PATH[endpoint],
			timeout: REQUEST_TIMEOUT_MS,
			json: true,
			headers: { ...requestOptions.headers, Accept: 'application/json' },
		};
	};
}

function apiMessage(body: unknown): string {
	if (!body || typeof body !== 'object') return '';
	const b = body as IDataObject;
	const err = b.error;
	let message = '';
	if (err && typeof err === 'object') message = String((err as IDataObject).message ?? '');
	else if (typeof err === 'string') message = err;
	else if (typeof b.message === 'string') message = b.message;
	return message.length > 300 ? `${message.slice(0, 297)}...` : message;
}

const STATUS_HINTS: Record<number, string> = {
	400: 'The API rejected the input. Check the values in this node.',
	401: 'The API key was rejected. Open the Lycorax credential, check the key and the key provider, and make sure you are subscribed to this Lycorax API on that marketplace.',
	402: 'This call needs a paid plan or more credits on your marketplace account.',
	403: 'Access denied. Make sure your key is subscribed to this Lycorax API (RapidAPI and ApyHub need a subscription per API, a free plan is enough).',
	404: 'Endpoint not found for this key provider. Check the key provider in the Lycorax credential.',
	413: 'The request is too large.',
	422: 'The page or domain could not be processed. Check the input.',
	429: 'Rate limit or monthly quota reached. Wait a moment, or raise your plan on the marketplace.',
	502: 'The site being checked did not answer correctly. Try again later.',
	503: 'The API is busy or hit a per-call limit. Try again in a minute.',
	504: 'The site being checked took too long to answer.',
};

/**
 * postReceive: turns HTTP errors into clear node errors. Only the API's own
 * error message and status are shown; request headers (and so keys) are never
 * part of the error.
 */
export const handleErrors: PostReceiveAction = async function (
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const status = response.statusCode;
	if (status >= 200 && status < 300) return items;

	const fromApi = apiMessage(response.body);
	const hint =
		STATUS_HINTS[status] ??
		(status >= 500 ? 'The API had a temporary problem. Try again later.' : '');
	throw new NodeOperationError(this.getNode(), fromApi || `Lycorax API returned HTTP ${status}`, {
		description: [hint, `HTTP status: ${status}`].filter(Boolean).join(' '),
		itemIndex: this.getItemIndex(),
	});
};
