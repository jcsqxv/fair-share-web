# FairShare web

The browser client for [fair-share-api](https://github.com/jcsqxv/fair-share-api): shared expenses,
balances and settlements for groups. Built with React 19, TypeScript, Vite, React Router, TanStack
Query, Tailwind CSS and shadcn/ui.

## Status

Sign-in, the typed API client and the routes work. The screens are placeholders.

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

`npm run build` doesn't read `.env.development`. Set all three when building for production: the
build passes without them, but the app then fails when it loads.

The host must answer unknown paths with `index.html`.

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
| `npm run api:types`    | Regenerates `src/api/schema.d.ts` from `openapi/openapi.json` |

## Updating the API types

1. Copy `docs/api/openapi.json` from `fair-share-api` over `openapi/openapi.json`.
2. Run `npm run api:types`.
3. Commit both files.

CI fails if they don't match. Don't edit `schema.d.ts` by hand.

## Project layout

| Path                | Holds                                                      |
| ------------------- | ---------------------------------------------------------- |
| `openapi`           | The API description the types are generated from           |
| `src/api`           | Typed client, `ApiError`, generated types                  |
| `src/app`           | Routes, page frame, query settings                         |
| `src/auth`          | Keycloak session and the sign-in screen                    |
| `src/components/ui` | shadcn/ui components; add with `npx shadcn@latest add`     |
| `src/config`        | Reads the settings above                                   |
| `src/pages`         | Screens                                                    |
| `src/test`          | Test setup, and the mock API data every test shares        |
| `src/account`       | The signed-in person's account, and people's shapes        |
| `src/groups`        | Groups list, new group, and a group's frame and first page |
| `src/balances`      | Who owes whom, and payments waiting for an answer          |
| `src/recurring`     | What repeats: its list, its page, and the dates it is due  |
| `src/settlements`   | Recording a payment, and the page where it's answered      |
| `src/invites`       | Joining a group, and requests to join                      |
| `src/money`         | Amounts in minor units, and the amount and currency fields |
| `src/expenses`      | Expenses                                                   |
