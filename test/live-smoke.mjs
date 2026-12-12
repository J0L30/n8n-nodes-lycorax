// Live smoke test of the built node against the real Lycorax APIs.
//
// It runs the node's own code path (operation preSend -> credential
// authenticate -> HTTPS call -> postReceive error handler) with a minimal
// stand-in for n8n's execution context. Keys are never read or printed here:
// set LYCORAX_IMAGE_SEO_KEY / LYCORAX_DOMAIN_KEY, or run where a gateway
// injects them on the wire.
//
// Usage: npm run build && node test/live-smoke.mjs
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Lycorax } = require('../dist/nodes/Lycorax/Lycorax.node.js');
const { LycoraxApi } = require('../dist/credentials/LycoraxApi.credentials.js');

const node = new Lycorax();
const credential = new LycoraxApi();
const credentials = {
	provider: 'direct',
	imageSeoApiKey: process.env.LYCORAX_IMAGE_SEO_KEY || 'injected-on-the-wire',
	domainApiKey: process.env.LYCORAX_DOMAIN_KEY || 'injected-on-the-wire',
};

function operation(resource, op) {
	const prop = node.description.properties.find(
		(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes(resource),
	);
	return prop.options.find((o) => o.value === op).routing;
}

function context(params, creds = credentials) {
	return {
		getNodeParameter: (name, fallback) => (name in params ? params[name] : fallback),
		getCredentials: async () => creds,
		getNode: () => ({
			name: 'Lycorax',
			type: 'n8n-nodes-lycorax.lycorax',
			typeVersion: 1,
			parameters: {},
		}),
		getItemIndex: () => 0,
	};
}

async function run(resource, op, params, creds = credentials) {
	const routing = operation(resource, op);
	const ctx = context(params, creds);
	let options = { ...routing.request, url: '', headers: {} };
	for (const pre of routing.send.preSend) options = await pre.call(ctx, options);
	options = await credential.authenticate(creds, options);
	const url = new URL(options.url, options.baseURL);
	for (const [k, v] of Object.entries(options.qs ?? {})) url.searchParams.set(k, String(v));
	const init = { method: options.method, headers: { ...options.headers } };
	if (options.body) {
		init.body = JSON.stringify(options.body);
		init.headers['Content-Type'] = 'application/json';
	}
	const res = await fetch(url, init);
	const body = await res.json().catch(() => ({}));
	const items = [{ json: body }];
	const out = await routing.output.postReceive[0].call(ctx, items, {
		statusCode: res.status,
		headers: Object.fromEntries(res.headers),
		body,
	});
	return { status: res.status, url: `${url.origin}${url.pathname}`, json: out[0].json };
}

async function expectError(label, fn, pattern) {
	try {
		await fn();
		console.log(`FAIL  ${label}: no error`);
		return false;
	} catch (e) {
		const ok =
			pattern.test(e.message) && !/injected-on-the-wire/.test(e.message + (e.description ?? ''));
		console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${e.message}`);
		return ok;
	}
}

let failures = 0;
const check = (cond, label, detail) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? `: ${detail}` : ''}`);
	if (!cond) failures++;
};

// 1. Image SEO > Audit Page
{
	const r = await run('imageSeo', 'auditPage', { url: 'https://example.com', lang: 'auto' });
	const j = r.json;
	check(
		r.status === 200 && typeof j.score === 'number',
		'Image SEO / Audit Page (https://example.com)',
		`HTTP ${r.status}, score ${j.score}, grade ${j.grade}, images found ${j.images?.total_found}`,
	);
}
// 2. Domain > Check
{
	const r = await run('domain', 'check', { domain: 'example.com', options: { brands: 'paypal' } });
	const j = r.json;
	check(
		r.status === 200 && j.domain === 'example.com',
		'Domain / Check (example.com, brands=paypal)',
		`HTTP ${r.status}, registered ${j.registered}, risk ${j.risk?.score ?? j.risk_score ?? '?'}`,
	);
}
// 3. Domain > Bulk Check
{
	const r = await run('domain', 'bulkCheck', {
		domains: 'example.com, wikipedia.org\nexample.com',
		options: {},
	});
	const j = r.json;
	const n = (j.results ?? []).length;
	check(
		r.status === 200 && n === 2,
		'Domain / Bulk Check (example.com, wikipedia.org + duplicate)',
		`HTTP ${r.status}, ${n} results`,
	);
}
// 4. Domain > Availability
{
	const r = await run('domain', 'availability', { name: 'example', tlds: 'com, .org' });
	const j = r.json;
	check(
		r.status === 200 && (j.results ?? []).length === 2,
		'Domain / Availability (example: com, org)',
		`HTTP ${r.status}, ${(j.results ?? []).map((x) => `${x.domain}=${x.status}`).join(', ')}`,
	);
}

// Input validation: these must fail before any request is sent.
const v = [
	['rejects ftp:// URL', () => run('imageSeo', 'auditPage', { url: 'ftp://example.com/' }), /http/],
	[
		'rejects URL with user:pass',
		() => run('imageSeo', 'auditPage', { url: 'https://a:b@example.com/' }),
		/username or password/,
	],
	[
		'rejects localhost',
		() => run('imageSeo', 'auditPage', { url: 'http://localhost:80/' }),
		/public/,
	],
	[
		'rejects port 8080',
		() => run('imageSeo', 'auditPage', { url: 'https://example.com:8080/' }),
		/ports/,
	],
	[
		'rejects bad domain',
		() => run('domain', 'check', { domain: 'exa mple', options: {} }),
		/spaces|valid/,
	],
	[
		'rejects 11 domains in bulk',
		() =>
			run('domain', 'bulkCheck', {
				domains: Array.from({ length: 11 }, (_, i) => `d${i}.com`).join(','),
				options: {},
			}),
		/at most 10/,
	],
	['rejects name with dot', () => run('domain', 'availability', { name: 'lycorax.com' }), /dot/],
	[
		'rejects 11 TLDs',
		() =>
			run('domain', 'availability', {
				name: 'lycorax',
				tlds: 'a1,b2,c3,d4,e5,f6,g7,h8,i9,j0,k1'.replace(/\d/g, 'x'),
			}),
		/at most 10|invalid/,
	],
	[
		'ApyHub: Domain Check explains it is not offered',
		() =>
			run(
				'domain',
				'check',
				{ domain: 'example.com', options: {} },
				{ provider: 'apyhub', apyToken: 'x' },
			),
		/not offered/,
	],
];
for (const [label, fn, re] of v) if (!(await expectError(label, fn, re))) failures++;

// Credential: keys only go to Lycorax hosts over HTTPS.
for (const [label, opts] of [
	['credential refuses a third-party host', { url: 'https://attacker.example/steal' }],
	[
		'credential refuses plain http to a Lycorax host',
		{ url: 'http://lycorax-domain-api.j0l30.workers.dev/v1/domain/check' },
	],
	[
		'credential refuses a RapidAPI host with a Direct key',
		{
			url: 'https://domain-reputation-rdap-lookup-dns-and-dmarc-checker4.p.rapidapi.com/v1/domain/check',
		},
	],
]) {
	if (!(await expectError(label, () => credential.authenticate(credentials, opts), /refused/)))
		failures++;
}
// Credential: wrong key gives a clear error and no key in the message.
{
	const bad = { provider: 'direct', domainApiKey: 'wrong-key', imageSeoApiKey: 'wrong-key' };
	const routing = operation('domain', 'availability');
	const ctx = context({ name: 'example', tlds: 'com' }, bad);
	// Bypass the wire injection by calling the API through a host alias is not possible,
	// so this check only verifies the error text produced for a 401 body.
	const out = routing.output.postReceive[0].call(ctx, [{ json: {} }], {
		statusCode: 401,
		headers: {},
		body: {
			error: { code: 'unauthorized', message: 'Missing or invalid marketplace credentials.' },
		},
	});
	if (
		!(await expectError(
			'401 maps to a clear message without the key',
			() => out,
			/invalid marketplace credentials/,
		))
	)
		failures++;
}
// RapidAPI provider headers (no call made).
{
	const o = await credential.authenticate(
		{ provider: 'rapidapi', apiKey: 'k' },
		{
			baseURL: 'https://image-seo-checker-api-alt-text-checker-page-audit.p.rapidapi.com',
			url: '/v1/image-seo/audit',
		},
	);
	check(
		o.headers['X-RapidAPI-Host'] ===
			'image-seo-checker-api-alt-text-checker-page-audit.p.rapidapi.com' &&
			o.headers['X-RapidAPI-Key'] === 'k',
		'RapidAPI: X-RapidAPI-Key + X-RapidAPI-Host headers set',
	);
}

// Credential test request: resolve its expressions for each provider.
{
	const t = credential.test.request;
	const resolve = (expr, c) => new Function('$credentials', `return (${expr.slice(3, -2)});`)(c);
	const cases = [
		[
			{ provider: 'rapidapi' },
			'https://domain-reputation-rdap-lookup-dns-and-dmarc-checker4.p.rapidapi.com/v1/domain/availability?name=example&tlds=com',
		],
		[
			{ provider: 'apyhub' },
			'https://api.eu.apyhub.com/freejosephe/check-domain-availability-across-tlds/v1/domain/availability?name=example&tlds=com',
		],
		[
			{ provider: 'direct', domainApiKey: 'x' },
			'https://lycorax-domain-api.j0l30.workers.dev/v1/domain/availability?name=example&tlds=com',
		],
		[
			{ provider: 'direct', imageSeoApiKey: 'x' },
			'https://lycorax-image-seo-api.j0l30.workers.dev/v1/image-seo/audit?url=https%3A%2F%2Fexample.com%2F',
		],
	];
	for (const [c, want] of cases) {
		const got = resolve(t.baseURL, c) + resolve(t.url, c);
		check(
			got === want,
			`credential test URL for ${c.provider}${c.domainApiKey ? ' (domain key)' : c.imageSeoApiKey ? ' (image key only)' : ''}`,
			got,
		);
	}
	// And the real call the credential test makes on Direct keys:
	const opts = await credential.authenticate(credentials, {
		baseURL: resolve(t.baseURL, credentials),
		url: resolve(t.url, credentials),
	});
	const res = await fetch(new URL(opts.url, opts.baseURL), { headers: opts.headers });
	check(res.status === 200, 'credential test request (Direct) returns 200', `HTTP ${res.status}`);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
