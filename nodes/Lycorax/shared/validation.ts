/**
 * Input checks that run before any request leaves n8n.
 *
 * Why here and not only in the API: a bad value should fail fast with a clear
 * message, cost the user no API quota, and never send something to the API
 * that it would reject anyway. The API keeps its own checks (defence in depth).
 *
 * Every function returns the cleaned value or calls `fail` with a message that
 * is safe to show (it never contains keys).
 */

/** Raises a validation failure. The caller turns it into a NodeOperationError. */
export type Fail = (message: string) => never;

export const MAX_BULK_DOMAINS = 10;
export const MAX_BRANDS = 10;
export const MAX_OWNED = 10;
export const MAX_TLDS = 10;
const MAX_URL_LENGTH = 2048;
const MAX_DOMAIN_INPUT = 300;
const MAX_BRAND_LENGTH = 40;

// Letters, digits and hyphens; no leading/trailing hyphen; 1-63 chars (RFC 1035 label).
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
// A TLD is letters only, or an IDN TLD in punycode (xn--...).
const TLD = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
// The control characters and whitespace a pasted value should never carry.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function clean(value: unknown): string {
	return String(value ?? '').trim();
}

/** Splits a comma or newline separated list, drops blanks and duplicates. */
export function splitList(value: unknown): string[] {
	const items = clean(value)
		.split(/[\n,]+/)
		.map((s) => s.trim())
		.filter(Boolean);
	return [...new Set(items)];
}

/** A public http(s) page URL, as the Image SEO API accepts it. */
export function validatePageUrl(value: unknown, fail: Fail): string {
	const raw = clean(value);
	if (!raw) fail('Page URL is required, for example https://example.com/');
	if (raw.length > MAX_URL_LENGTH) {
		fail(`Page URL is too long (max ${MAX_URL_LENGTH} characters).`);
	}
	if (CONTROL_CHARS.test(raw)) fail('Page URL contains invalid characters.');
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return fail(
			`"${shorten(raw)}" is not a valid URL. Use a full address such as https://example.com/page`,
		);
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') {
		fail('Page URL must start with http:// or https://');
	}
	if (url.username || url.password) {
		fail('Page URL must not contain a username or password. Remove the "user:pass@" part.');
	}
	if (url.port && url.port !== '80' && url.port !== '443') {
		fail('Only the standard web ports (80 and 443) can be audited.');
	}
	const host = url.hostname.toLowerCase();
	if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
		fail('Only public websites can be audited, not local addresses.');
	}
	if (!host.includes('.')) {
		fail(`"${shorten(host)}" is not a public host name.`);
	}
	return url.toString();
}

/**
 * A registrable domain. Accepts "example.com", "www.example.com" or a full
 * URL (the host is taken from it). IDNs are converted to punycode.
 */
export function validateDomain(value: unknown, fail: Fail, field = 'Domain'): string {
	const raw = clean(value);
	if (!raw) fail(`${field} is required, for example example.com`);
	if (raw.length > MAX_DOMAIN_INPUT) {
		fail(`${field} is too long (max ${MAX_DOMAIN_INPUT} characters).`);
	}
	if (CONTROL_CHARS.test(raw) || /\s/.test(raw)) {
		fail(`${field} "${shorten(raw)}" contains spaces or invalid characters.`);
	}
	const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw);
	let url: URL | undefined;
	try {
		url = new URL(hasScheme ? raw : `http://${raw}`);
	} catch {
		url = undefined;
	}
	if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
		return fail(`${field} "${shorten(raw)}" is not a valid domain.`);
	}
	const host = url.hostname.toLowerCase().replace(/\.$/, '');
	const labels = host.split('.');
	const tld = labels[labels.length - 1];
	const valid =
		host.length <= 253 && labels.length >= 2 && labels.every((l) => LABEL.test(l)) && TLD.test(tld);
	if (!valid) {
		fail(`${field} "${shorten(raw)}" is not a valid domain. Use a name like example.com`);
	}
	return host;
}

export function validateDomainList(value: unknown, fail: Fail): string[] {
	const items = splitList(value);
	if (items.length === 0) {
		fail('Add at least one domain, separated by commas or new lines.');
	}
	if (items.length > MAX_BULK_DOMAINS) {
		fail(
			`Bulk check accepts at most ${MAX_BULK_DOMAINS} domains per call (got ${items.length}). Split the list or loop over smaller batches.`,
		);
	}
	return [...new Set(items.map((d) => validateDomain(d, fail)))];
}

/** Brand names to test for look-alikes, e.g. "paypal". */
export function validateBrands(value: unknown, fail: Fail): string[] {
	const items = splitList(value);
	if (items.length > MAX_BRANDS) {
		fail(`Use at most ${MAX_BRANDS} brand names.`);
	}
	for (const b of items) {
		if (b.length > MAX_BRAND_LENGTH || CONTROL_CHARS.test(b)) {
			fail(`Brand "${shorten(b)}" is invalid (max ${MAX_BRAND_LENGTH} characters, plain text).`);
		}
	}
	return items;
}

/** Domains you own, so they are never flagged as look-alikes of themselves. */
export function validateOwned(value: unknown, fail: Fail): string[] {
	const items = splitList(value);
	if (items.length > MAX_OWNED) {
		fail(`Use at most ${MAX_OWNED} owned domains.`);
	}
	for (const o of items) {
		if (o.length > MAX_DOMAIN_INPUT || CONTROL_CHARS.test(o) || /\s/.test(o)) {
			fail(`Owned domain "${shorten(o)}" is invalid.`);
		}
	}
	return items;
}

/** The name part of a domain, without TLD (e.g. "lycorax"). */
export function validateName(value: unknown, fail: Fail): string {
	const name = clean(value).toLowerCase();
	if (!name) fail('Name is required, for example lycorax');
	if (name.includes('.')) {
		fail(
			'Name must not contain a dot. Enter only the name (lycorax) and list the extensions in TLDs.',
		);
	}
	if (!LABEL.test(name)) {
		fail(
			`Name "${shorten(name)}" is invalid: use 1-63 letters, digits or hyphens, not starting or ending with a hyphen.`,
		);
	}
	return name;
}

export function validateTlds(value: unknown, fail: Fail): string[] {
	const items = splitList(value).map((t) => t.toLowerCase().replace(/^\./, ''));
	if (items.length === 0) return [];
	if (items.length > MAX_TLDS) {
		fail(`Use at most ${MAX_TLDS} TLDs per call (got ${items.length}).`);
	}
	for (const t of items) {
		if (!TLD.test(t)) {
			fail(`TLD "${shorten(t)}" is invalid. Use values like com, net, ma, io.`);
		}
	}
	return [...new Set(items)];
}

function shorten(s: string): string {
	return s.length > 80 ? `${s.slice(0, 77)}...` : s;
}
