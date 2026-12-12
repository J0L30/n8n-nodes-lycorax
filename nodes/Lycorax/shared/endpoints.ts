/**
 * Where each Lycorax API lives, per key provider.
 *
 * Why a provider map: the same two Lycorax APIs are sold through more than one
 * gateway. A public user gets a key from a marketplace (RapidAPI or ApyHub);
 * the direct Cloudflare Workers only accept gateway keys issued by Lycorax.
 * Paths are identical everywhere, only the base URL and the auth header change.
 *
 * This list is also the allowlist used by the credential: a key is only ever
 * attached to a request whose host is listed here, over HTTPS.
 */

export type Provider = 'rapidapi' | 'apyhub' | 'direct';
export type Api = 'imageSeo' | 'domain';
export type Endpoint = 'imageSeoAudit' | 'domainCheck' | 'domainBulk' | 'domainAvailability';

export const PROVIDER_LABELS: Record<Provider, string> = {
	rapidapi: 'RapidAPI',
	apyhub: 'ApyHub',
	direct: 'Lycorax Direct',
};

export const ENDPOINT_API: Record<Endpoint, Api> = {
	imageSeoAudit: 'imageSeo',
	domainCheck: 'domain',
	domainBulk: 'domain',
	domainAvailability: 'domain',
};

export const ENDPOINT_PATH: Record<Endpoint, string> = {
	imageSeoAudit: '/v1/image-seo/audit',
	domainCheck: '/v1/domain/check',
	domainBulk: '/v1/domain/bulk',
	domainAvailability: '/v1/domain/availability',
};

/** Base URL per provider and endpoint. `undefined` = not offered on that provider. */
export const BASE_URLS: Record<Provider, Partial<Record<Endpoint, string>>> = {
	rapidapi: {
		imageSeoAudit: 'https://image-seo-checker-api-alt-text-checker-page-audit.p.rapidapi.com',
		domainCheck: 'https://domain-reputation-rdap-lookup-dns-and-dmarc-checker4.p.rapidapi.com',
		domainBulk: 'https://domain-reputation-rdap-lookup-dns-and-dmarc-checker4.p.rapidapi.com',
		domainAvailability:
			'https://domain-reputation-rdap-lookup-dns-and-dmarc-checker4.p.rapidapi.com',
	},
	apyhub: {
		imageSeoAudit: 'https://api.eu.apyhub.com/freejosephe/audit-webpage-images-for-seo',
		domainAvailability:
			'https://api.eu.apyhub.com/freejosephe/check-domain-availability-across-tlds',
	},
	direct: {
		imageSeoAudit: 'https://lycorax-image-seo-api.j0l30.workers.dev',
		domainCheck: 'https://lycorax-domain-api.j0l30.workers.dev',
		domainBulk: 'https://lycorax-domain-api.j0l30.workers.dev',
		domainAvailability: 'https://lycorax-domain-api.j0l30.workers.dev',
	},
};

export const DIRECT_IMAGE_SEO_HOST = 'lycorax-image-seo-api.j0l30.workers.dev';
export const DIRECT_DOMAIN_HOST = 'lycorax-domain-api.j0l30.workers.dev';

/** Every host a Lycorax key may be sent to, per provider. */
export function allowedHosts(provider: Provider): string[] {
	const hosts = new Set<string>();
	for (const base of Object.values(BASE_URLS[provider])) {
		if (base) hosts.add(new URL(base).hostname);
	}
	return [...hosts];
}

export function isProvider(value: unknown): value is Provider {
	return value === 'rapidapi' || value === 'apyhub' || value === 'direct';
}
