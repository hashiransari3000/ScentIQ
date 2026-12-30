# ScentIQ  ·  Amplify

[Discover scents](https://scentiq-test.amplify.app/) · [Browse the catalogue](https://scentiq-test.amplify.app/#catalogue) · [Find alternatives](https://scentiq-test.amplify.app/#dupes)

ScentIQ helps people choose a fragrance, compare prices and keep a personal perfume vault. This repository contains the independent AWS Amplify app. The Vercel service and academic Python environment remain separate.

## What you can try

- Search 140,228 fragrances, browse notes and compare three bottles.
- Explore similarities, affordable alternatives and the originals behind popular dupes. Savings use matched USD price types.
- Take a scent quiz, swipe through suggestions, pick a gift or choose what to wear from the vault.
- Describe a fragrance in English or Roman Urdu. Matching runs on the visitor's device.
- Keep a guest collection locally or sign in to sync ownership, reactions and a wishlist. Email accounts support password recovery. Username accounts can request a recovery email link from Vault & privacy before losing access.
- Opt into community preferences in account settings. Opting out removes your votes from the next calculation. Votes are grouped by fragrance family. At least three distinct non-tied contributors are needed for a group.

## Development

Use Node 24 and run `npm ci`, then `npm run dev`. Without an Amplify backend, the site runs in guest mode. To connect a development backend, set only its public URL and publishable key in the process environment using `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Never put a privileged key in the frontend.

## Delivery and checks

The Amplify build command is `npm run verify`. It generates a first-page snapshot, checks the catalogue, model behavior, signup errors, consent-weighted recommendations and caching, then compiles TypeScript and builds Vite assets. Amplify runs the migrations in order. Keep schema changes backward-compatible with the last successful release.

The live and preview environments are isolated from the original site. Owner statistics are accessible through a separate local Windows utility. This repository contains no dashboard read credential, visitor history or account exports.

Read [catalogue sources and usage terms](SOURCES.md) before redistribution.
