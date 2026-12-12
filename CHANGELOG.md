# Changelog

## 0.1.0 (unreleased)

- First version: one **Lycorax** node with the Image SEO resource (Audit Page) and the Domain resource (Check, Bulk Check, Availability).
- One **Lycorax API** credential with a key provider choice (RapidAPI, ApyHub, Lycorax Direct) and a working credential test.
- Input checks before any call: http(s) URLs only, ports 80/443, no `user:pass@` in URLs, valid domain format, at most 10 bulk domains, brands, owned domains and TLDs.
- Keys are sent only as headers, only over HTTPS, and only to the Lycorax API hosts of the chosen provider.
