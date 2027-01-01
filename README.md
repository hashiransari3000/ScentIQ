<div align="center">

<img src="public/rose-bottle.svg" width="62" alt="">

# ScentIQ

Find a fragrance for the occasion, compare alternatives and keep track of the bottles you love.

**[Open ScentIQ](https://scentiq-test.amplify.app/) · [Browse 140,228 perfumes](https://scentiq-test.amplify.app/#catalogue) · [Take the quiz](https://scentiq-test.amplify.app/#quiz)**

</div>

[![ScentIQ home page with the scent quiz, fragrance families and discovery tools](docs/images/discover.jpg)](https://scentiq-test.amplify.app/)

## Start with a question

| What you want to know | Where to start |
| --- | --- |
| What should I wear to university? | [Take the quiz](https://scentiq-test.amplify.app/#quiz) and choose an occasion, or skip unfamiliar questions. |
| Can I search in Roman Urdu? | [Describe a scent](https://scentiq-test.amplify.app/#ask?q=gym+k+lye+purfume+chahye). Try “gym k lye purfume chahye” or “fresh for university under $40”. |
| What smells like a perfume I already own? | [Open Creed Aventus](https://scentiq-test.amplify.app/#perfume/9828), explore similar scents and compare up to three bottles. |
| Is there a less expensive alternative? | [Find dupes](https://scentiq-test.amplify.app/#dupes) shows price differences and scent similarity separately. You can also start with an alternative and find the original. |
| How do I discover my taste? | [Explore eight scent families](https://scentiq-test.amplify.app/#universe) or [swipe through perfumes](https://scentiq-test.amplify.app/#swipe) in a short round or endless mode. |
| What can I wear today? | [Choose from your collection](https://scentiq-test.amplify.app/#today) using the occasion and local weather, or [find a gift](https://scentiq-test.amplify.app/#gifts) for someone else. |

## Reading a recommendation

[![Creed Aventus with its scent notes, collection controls and similar perfumes](docs/images/aventus.jpg)](https://scentiq-test.amplify.app/#perfume/9828)

A similarity ring compares the listed notes and broader scent traits of two fragrances. The browser shortlists up to 450 candidates by cosine similarity. An ensemble of decision trees trained on community comparisons then ranks the candidates. That is why the highest percentage can appear further down the list.

[![Alternative finder with original and alternative bottles, brand filters and scent matches](docs/images/alternatives.jpg)](https://scentiq-test.amplify.app/#dupes)

Price comparisons use the same price type on both sides. Check the bottle sizes and linked sources before buying. Prices are historical snapshots, and a high scent match does not guarantee identical wear.

## Your vault and privacy

[My vault](https://scentiq-test.amplify.app/#vault) keeps owned bottles, reactions, a wishlist and an estimated collection value based on available prices. Ownership is a weak preference signal. An explicit like or dislike takes priority. After both kinds of feedback, a personal Naive Bayes model adjusts the ranking.

- **Guest mode** stores your collection in the current browser. Sign in to sync across devices.
- **Account recovery** uses email. Username users can link a recovery email in Vault & privacy.
- **Community recommendations** use optional feedback grouped by scent family. At least three distinct contributors with non-tied preferences must contribute before a group counts. Ownership and wishlist entries stay private.
- **Visit counts** are visible only to the owner. Do Not Track and Global Privacy Control opt out.

## Run locally

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Guest mode works without a backend. To test account features, set `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` in the process environment before starting Vite. Use only a public endpoint and publishable key. Never expose privileged credentials in the client.

### Verify a change

```sh
npm run verify
```

This prepares the first catalogue page, runs the tests, checks TypeScript and builds the production site in `dist/`. Use `npm run preview` to inspect that build locally.

## How the application fits together

| Component | Responsibility |
| --- | --- |
| [React and TypeScript](src/main.tsx) | Navigation, discovery, comparison and the vault |
| [Catalogue worker](src/catalogue.worker.ts) | Loads catalogue data without blocking the interface |
| [Recommendation engine](src/engine.mjs) | Scent comparison, ranking and personal recommendations |
| [Search](src/intent.mjs) | Recognizes English and Roman Urdu fragrance requests in the browser |
| [Catalogue preparation](tools/prepare.mjs) | Generates the initial results and a content version for caching |
| [Database migrations](migrations/) | Account data, vault persistence and consent controls |
| [Tests](tests/) | Checks ranking, account behavior, privacy and catalogue caching |

### AWS Amplify

[Amplify configuration](amplify.jsonc) defines the install and verification steps. The production site tracks `main`. The separate preview environment tracks `amplify-preview`. Automatic pull request previews are disabled. Add new, backward-compatible migrations and preserve applied SQL files byte for byte.

## Data and credits

See [sources and reuse terms](SOURCES.md) for catalogue attribution, images, alternative suggestions, price references and licensing. The adapted catalogue uses [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Created by [Hashir Ansari](https://github.com/hashiransari3000).
