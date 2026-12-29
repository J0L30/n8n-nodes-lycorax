# n8n-nodes-lycorax

An [n8n](https://n8n.io/) community node for the **Lycorax APIs**:

- **Image SEO**: audit one web page for image SEO. You get every image's alt text, size, format, dimensions and lazy loading, page SEO signals, a score, and suggested alt text in English, French or Arabic.
- **Domain**: check a domain's reputation (RDAP registration, DNS, SPF, DMARC, DNSSEC, HTTPS, look-alike checks against your brands, with an explained risk score), check up to 10 domains at once, and see whether a name is free across TLDs.

[Installation](#installation) ·
[Credentials](#credentials) ·
[Operations](#operations) ·
[Example usage](#example-usage) ·
[Privacy and security](#privacy-and-security) ·
[Compatibility](#compatibility) ·
[Resources](#resources)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) and install the package `n8n-nodes-lycorax`.

In n8n: **Settings → Community Nodes → Install**, enter `n8n-nodes-lycorax`, and confirm. (The npm package is being published; until it appears on npm, use the manual install below.)

### Manual install (self-hosted n8n)

The packed release is in [`release/`](release/) (checksum in `release/SHA256SUMS`). In your n8n nodes folder (n8n provides `n8n-workflow` itself, so peer installs are skipped):

```bash
mkdir -p ~/.n8n/nodes && cd ~/.n8n/nodes
npm init -y   # only the first time
npm install --legacy-peer-deps https://raw.githubusercontent.com/J0L30/n8n-nodes-lycorax/main/release/n8n-nodes-lycorax-0.1.0.tgz
```

Restart n8n and search for **Lycorax** in the nodes panel. The package has zero runtime dependencies.

## Credentials

The node uses one credential, **Lycorax API**. First choose the **Key Provider**, the place your key comes from:

| Key provider | Where to get a key | Operations it covers | Header sent |
| --- | --- | --- | --- |
| **RapidAPI** (recommended) | Subscribe to [Lycorax Image SEO](https://rapidapi.com/freejosephe/api/image-seo-checker-api-alt-text-checker-page-audit) and/or [Lycorax Domain Reputation](https://rapidapi.com/freejosephe/api/domain-reputation-rdap-lookup-dns-and-dmarc-checker4) on RapidAPI, then copy your application key | All four operations | `X-RapidAPI-Key`, `X-RapidAPI-Host` |
| **ApyHub** | Use [Audit Webpage Images for SEO](https://apyhub.com/freejosephe/service/audit-webpage-images-for-seo) and [Check Domain Availability Across TLDs](https://apyhub.com/freejosephe/service/check-domain-availability-across-tlds) on ApyHub, then copy your API token | Image SEO: Audit Page, Domain: Availability | `apy-token` |
| **Lycorax Direct** | Gateway keys issued by Lycorax Technologies (one per API) | All four operations | `X-Lycorax-Gateway-Key` |

Also available on [API.market](https://api.market/store/lycorax/domain-reputation-api).


Setup:

1. In n8n, open **Credentials → New** and pick **Lycorax API**.
2. Choose the key provider and paste your key. Keys are stored in n8n's encrypted credential store, in password fields.
3. Click **Save**. n8n tests the key with one light call (availability of `example.com`). It counts as one call on your plan.

Plans and free limits are set on each marketplace. Check the listing's pricing page for current limits.

## Operations

### Image SEO

| Operation | What it does | Inputs |
| --- | --- | --- |
| **Audit Page** | Audits one public page: images (alt text problems, file size, WebP/AVIF, width/height, lazy loading), page SEO signals, score and grade, and suggested alt text | **Page URL** (http or https, ports 80/443), **Alt Text Language** (Auto-Detect, English, French, Arabic) |

The API audits a single page per call (no crawling) and honours the site's `robots.txt`.

### Domain

| Operation | What it does | Inputs |
| --- | --- | --- |
| **Check** | Full reputation check of one domain | **Domain** (a domain or URL; IDNs are accepted), optional **Brands to Protect** and **Domains You Own** (max 10 each) |
| **Bulk Check** | Lighter check (RDAP, MX, SPF, DMARC) of up to 10 domains in one call | **Domains** (comma or new line separated, max 10, duplicates removed), same options as Check |
| **Availability** | Registration status of a name across TLDs, using RDAP | **Name** (without extension), **TLDs** (max 10, default `com,net,org,io,app`) |

"Not found in RDAP" means the registry has no record, so the name is likely free. Reserved or premium names can still be unavailable, so always confirm at a registrar.

### Input checks

Before any call leaves n8n, the node checks the input and stops with a clear message if something is wrong, so a bad value never costs you a call:

- Page URLs must be `http://` or `https://`, use port 80 or 443, have no `user:password@` part, and point to a public host name (not `localhost`).
- Domains must be valid host names (labels of letters, digits and hyphens, a real TLD).
- Bulk Check takes at most 10 domains. Brands, owned domains and TLDs take at most 10 each.

The node also works as an **AI Agent tool** (`usableAsTool`).

## Example usage

**Audit your product pages every week.** Use Schedule Trigger → a list of page URLs (for example from Google Sheets) → **Lycorax: Image SEO → Audit Page** → IF `{{$json.score}} < 70` → send yourself the `images` findings by email or Slack.

**Watch for look-alike domains of your brand.** Use Schedule Trigger → **Lycorax: Domain → Bulk Check** with your list of suspicious domains, and set **Brands to Protect** to `yourbrand` and **Domains You Own** to `yourbrand.com` → filter results with a high risk score → alert.

**Name check before a launch.** Use Form Trigger (name) → **Lycorax: Domain → Availability** with TLDs `com,net,ma,io` → reply with the names marked `likely_available`.

Example output of **Domain → Availability** (shortened):

```json
{
  "name": "example",
  "results": [
    { "domain": "example.com", "status": "registered", "likely_available": false, "registrar": "RESERVED-Internet Assigned Numbers Authority" },
    { "domain": "example.org", "status": "registered_dns_only", "likely_available": false }
  ],
  "note": "\"Not found in RDAP\" means the registry has no record. Reserved or premium names can still be unavailable at registrars."
}
```

Errors are clear and never contain your key. For example: *"The API key was rejected. Open the Lycorax credential, check the key and the key provider…"* (HTTP 401), or *"Rate limit or monthly quota reached…"* (HTTP 429). Turn on the node's **On Error → Continue** setting to keep a workflow running item by item.

## Privacy and security

**What the node sends.** It sends only what an operation needs, over HTTPS, to the Lycorax API host of the provider you chose:

- Audit Page: the page URL and the language choice.
- Check / Bulk Check: the domain(s), and the brand names and owned domains if you set them.
- Availability: the name and the TLD list.
- Your key, in a request header. Never in the URL, never in the node output, never in error messages, and never logged by the node.

**What the node does not do.** It has no telemetry, no tracking, and no runtime dependencies, and it calls no host except the Lycorax APIs. The credential refuses to attach your key to any other host or to plain `http://`, even if you pick it in an HTTP Request node.

**What the APIs do with it.** The Lycorax APIs run on Cloudflare Workers.

- To answer, they read public data only: the audited page, its `robots.txt` and its images (Image SEO), or the public RDAP registries, DNS over HTTPS (Cloudflare and Google resolvers) and the domain's home page (Domain).
- They have no database and no user accounts. Results are kept in Cloudflare's edge cache for up to 1 hour, so a repeated call is fast. Cloudflare's platform request logs, which include the request URL, are used for debugging only and expire on Cloudflare's short retention schedule.
- Your data is never sold or shared.
- If you use RapidAPI or ApyHub, that marketplace also handles your requests under its own privacy policy.

Found a security issue? See [SECURITY.md](SECURITY.md).

## Compatibility

- Built with `@n8n/node-cli` 1.5.5 against `n8n-workflow` 3.x (n8n Nodes API version 1).
- Requires an n8n version that supports community nodes (n8n 1.x and later).
- Declarative node with no runtime dependencies.

## Development

```bash
npm install
npm run lint
npm run build
npm run dev                  # starts n8n with this node loaded
node test/live-smoke.mjs     # live checks; set LYCORAX_IMAGE_SEO_KEY and LYCORAX_DOMAIN_KEY (Direct keys)
```

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Image SEO API OpenAPI](https://lycorax-image-seo-api.j0l30.workers.dev/openapi.json)
- [Domain API OpenAPI](https://lycorax-domain-api.j0l30.workers.dev/openapi.json)

## Version history

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)

---

Made with love by Youssef Ferri, Lycorax Technologies.
