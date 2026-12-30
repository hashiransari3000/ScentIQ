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

Pushes to `main` automatically build and publish [the Amplify site](https://scentiq-test.amplify.app/). Check the commit and release status in **Amplify → scentiq-test → Deployments**. Automatic pull request previews are off. The separate preview environment tracks only the reserved `amplify-preview` branch.

Amplify installs the locked dependencies with `npm ci` and runs `npm run verify`. This generates the first catalogue page, checks the model, account handling, consent and cache behavior, then compiles TypeScript and builds the Vite assets in `dist`. Run the same commands locally before pushing.

Database migrations run before the frontend build. Keep previously applied files unchanged and make new migrations compatible with the currently served version.

The live and preview environments are isolated from the original site. Owner statistics are accessible through a separate local Windows utility. This repository contains no dashboard read credential, visitor history or account exports.

Read [catalogue sources and usage terms](SOURCES.md) before redistribution.
