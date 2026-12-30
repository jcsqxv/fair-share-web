# FairShare web

FairShare keeps track of what a group spends together, in a shared flat or on a trip, and works out
who owes whom. This is the web app; the API and the sign-in pages are in
[fair-share-api](https://github.com/jcsqxv/fair-share-api). It runs at
<https://fairshare.palmcircuit.com>, where it is being tested.

Built with React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS and shadcn/ui.

## Worth a look

- [`src/expenses/outcome.ts`](src/expenses/outcome.ts): what an expense means for the person adding
  it, in words, while they type.
- [`src/balances/standing.ts`](src/balances/standing.ts): which payment a group's first page shows,
  so that nobody pays twice.
- [`e2e/mocked/calls.spec.ts`](e2e/mocked/calls.spec.ts): how many API calls a group's pages
  make, and that they don't wait for each other.
- [`e2e/mocked/pages.spec.ts`](e2e/mocked/pages.spec.ts): every page in both themes and at several
  widths, checked for accessibility.
- [`build/hostingFiles.ts`](build/hostingFiles.ts): the content policy, worked out from the page that
  was built.
- [`hosting/deploy.sh`](hosting/deploy.sh): a deploy that checks the public address and goes back if
  it doesn't work.

## Prerequisites

- Node 22.22.2 or later. `.nvmrc` selects 24, which CI uses.
- Docker and a clone of `fair-share-api`, for the API and Keycloak.

## Setup

In the `fair-share-api` repo, start the API and the services it needs:

```bash
docker compose --profile app up -d --build --wait
```

In this repo:

```bash
npm ci
npm run dev
```

Open <http://localhost:3000> and sign in as `dev`, `alex` or `sam`, password `dev-password`. These
users exist only in the local Keycloak realm.

The port is fixed because the local API's CORS rule allows only port 3000. Vite stops if it is taken.

## Settings

`.env.development` holds the values for local development. Override them in `.env.local`, which isn't
committed. The values end up in the browser bundle, so never put a secret in one.

| Variable              | Meaning                                               | Local value                                  |
| --------------------- | ----------------------------------------------------- | -------------------------------------------- |
| `VITE_API_URL`        | API address, without `/api/v1`                        | `http://localhost:8186`                      |
| `VITE_OIDC_AUTHORITY` | Keycloak realm address; must equal the tokens' issuer | `http://localhost:8080/realms/fairshare-dev` |
| `VITE_OIDC_CLIENT_ID` | Public Keycloak client                                | `fairshare-api`                              |
| `VITE_PUBLIC_URL`     | The app's own public address, for link previews       | not set                                      |

`npm run build` doesn't read `.env.development`. Set the first three when building for production: the
build passes without them, but the app then fails when it loads. Without `VITE_PUBLIC_URL` the app
works, and a shared link shows its preview without the picture.

What the app online is built with is in `hosting/production.env`.

## Scripts

| Command                | Does                                                          |
| ---------------------- | ------------------------------------------------------------- |
| `npm run dev`          | Starts the dev server on port 3000                            |
| `npm run build`        | Checks types and builds into `dist`                           |
| `npm run preview`      | Serves the built app on port 3000                             |
| `npm run check`        | Runs `format:check`, `lint`, `build` and `test`, as CI does   |
| `npm run typecheck`    | Checks types                                                  |
| `npm run lint`         | Runs oxlint; warnings fail                                    |
| `npm run format`       | Formats everything with Prettier                              |
| `npm run format:check` | Checks formatting                                             |
| `npm run test`         | Runs the tests once                                           |
| `npm run test:watch`   | Reruns the tests on change                                    |
| `npm run e2e`          | Tests the built app in three browsers, with a fake API        |
| `npm run e2e:real`     | Tests the main story against the real API and Keycloak        |
| `npm run api:types`    | Regenerates `src/api/schema.d.ts` from `openapi/openapi.json` |

## Hosting and releases

The app is a Cloudflare Worker with static files. Merging into `main` puts it online, after CI has
passed. [Hosting](docs/HOSTING.md) covers the setup, releases and going back to an older version. When
the API changed too, it is released first.

## Pull requests

Work goes into `develop`, from a branch that starts with `feature/`, `bugfix/`, `chore/`, `docs/`,
`build/`, `test/` or `refactor/`. Only `develop` goes into `main`. A check refuses anything else.

## Tests in a browser

Install the browsers once with `npx playwright install chromium firefox webkit`.

`npm run e2e` needs no backend. It opens every page in both themes and at several widths, checks
accessibility, and goes through the main actions. It uses port 3100. CI runs it on six machines, each
with a part of the tests.

`npm run e2e:real` is for before a release. `dev` adds an expense, `alex` and `sam` pay their parts,
and `dev` confirms.

- It uses the API and Keycloak if they are running. If not, it says whether ports 8080 and 5432 are
  taken and asks before starting them. It never stops them.
- It looks for `fair-share-api` next to this folder. Set `FAIR_SHARE_API_DIR` if it is elsewhere.
- The three share one group, "End-to-end tests", which is made only if it is missing. Each run adds
  one expense and two payments, and everyone is square again afterwards.

## Updating the API types

1. Copy `docs/api/openapi.json` from `fair-share-api` over `openapi/openapi.json`.
2. Run `npm run api:types`.
3. Commit both files.

CI fails if they don't match. Don't edit `schema.d.ts` by hand.

## Project layout

| Path                | Holds                                                        |
| ------------------- | ------------------------------------------------------------ |
| `openapi`           | The API description the types are generated from             |
| `build`             | Vite plugins: headers, preloading, the link preview          |
| `hosting`           | The Worker, its settings and the deploy                      |
| `e2e`               | Tests in a browser: `mocked` for CI, `real` for the real API |
| `src/api`           | Typed client, `ApiError`, generated types                    |
| `src/app`           | Routes, page frame, query settings                           |
| `src/auth`          | Keycloak session, and the pages for signing in and out       |
| `src/components/ui` | shadcn/ui components; add with `npx shadcn@latest add`       |
| `src/config`        | Reads the settings above                                     |
| `src/pages`         | Screens                                                      |
| `src/test`          | Test setup, and the mock API data every test shares          |
| `src/pages/landing` | The page for visitors who aren't signed in                   |
| `src/legal`         | The privacy policy and the terms, as text files              |
| `src/tour`          | The tour, and hints that show once                           |
| `src/sidebars`      | The groups on the left, balances or activity on the right    |
| `src/account`       | The signed-in person's account, and people's shapes          |
| `src/phone`         | Phone numbers, and links to call or write                    |
| `src/groups`        | Groups list, new group, members, and a group's frame         |
| `src/balances`      | Who owes whom, and payments waiting for an answer            |
| `src/recurring`     | What repeats: its list, its page, and the dates it is due    |
| `src/settlements`   | Recording a payment, and the page where it's answered        |
| `src/invites`       | Joining a group, and requests to join                        |
| `src/money`         | Amounts in minor units, and the amount and currency fields   |
| `src/expenses`      | Expenses, their photos, and objections to them               |
| `src/comments`      | Comments on expenses and payments                            |
| `src/sharing`       | Messages to send to someone outside the app                  |
| `src/notifications` | What happened, and the number on the bell                    |
| `src/activity`      | What was done in a group                                     |
| `src/lists`         | Search, filters and order of every list                      |
