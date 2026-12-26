# FairShare web

The browser app for [fair-share-api](https://github.com/jcsqxv/fair-share-api): shared expenses,
balances and settlements for groups.

React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS and shadcn/ui.

## Run it

Needs Node 22.22.2 or later (24 in `.nvmrc`) and the backend's Docker stack.

```bash
# In the fair-share-api repo
docker compose --profile app up -d --build --wait

# Here
npm ci
npm run dev
```

Open <http://localhost:3000> and sign in as `dev`, `alex` or `sam`, password `dev-password`.

The port is fixed: the API's CORS rule allows only port 3000, so Vite stops if it is taken.

## Settings

`.env.development` holds the local values. Override them in `.env.local`, which isn't committed. They
end up in the browser bundle, so never put a secret in one. A production build needs all three set
when it is built.

| Variable              | Meaning                                               |
| --------------------- | ----------------------------------------------------- |
| `VITE_API_URL`        | API address, without `/api/v1`                        |
| `VITE_OIDC_AUTHORITY` | Keycloak realm address; must equal the tokens' issuer |
| `VITE_OIDC_CLIENT_ID` | Public Keycloak client                                |

## Commands

| Command              | Does                                            |
| -------------------- | ----------------------------------------------- |
| `npm run dev`        | Dev server on port 3000                         |
| `npm run check`      | Format check, lint, type check, build and tests |
| `npm run format`     | Formats everything                              |
| `npm run test:watch` | Tests, rerun on change                          |
| `npm run api:types`  | Regenerates `src/api/schema.d.ts`               |

## When the API changes

Copy `docs/api/openapi.json` from the backend over `openapi/openapi.json`, then run
`npm run api:types`. CI fails if the two don't match. Never edit `schema.d.ts` by hand.

## Layout

| Path                | Holds                                                  |
| ------------------- | ------------------------------------------------------ |
| `src/api`           | Typed client, `ApiError`, generated types              |
| `src/app`           | Routes, page frame, query settings                     |
| `src/auth`          | Keycloak session and the sign-in screen                |
| `src/components/ui` | shadcn/ui components; add with `npx shadcn@latest add` |
| `src/pages`         | Screens                                                |

Any static host works, if it answers unknown paths with `index.html`.
