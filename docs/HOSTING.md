# Hosting the web app for testers

This puts the web app online at `https://fairshare.palmcircuit.com`, and says how to run it. It is a Worker with
static files at Cloudflare, on the free plan. The API and Keycloak have a guide of their own, `docs/HOSTING.md` in
`fair-share-api`. Follow that one first.

`main` is what testers use. Merging into `main` puts the app online; merging into `develop` puts nothing online.

| File                           | Holds                                                                |
| ------------------------------ | -------------------------------------------------------------------- |
| `hosting/production.env`       | The public addresses, and whether search engines may list the site   |
| `hosting/wrangler.jsonc`       | The settings of the Worker                                           |
| `hosting/worker.ts`            | What unknown addresses and missing files get                         |
| `build/hostingFiles.ts`        | The security headers, with the content policy                        |
| `hosting/deploy.sh`            | Deploys, checks the public address, and goes back if it doesn't work |
| `.github/workflows/deploy.yml` | Runs that for a push to `main`, after CI has passed                  |

This repository is public, and so are the logs of its workflows. Keep the name of the Worker, the account ID and
the token out of commits, issues and pull requests.

- [First setup](#first-setup)
- [Secrets](#secrets)
- [Releases](#releases)
- [Going back to an older version](#going-back-to-an-older-version)
- [Letting search engines in](#letting-search-engines-in)
- [Moving to another domain](#moving-to-another-domain)
- [Looking after it](#looking-after-it)

## First setup

Do the steps in this order, in one terminal, from the root of this repository on an up-to-date `develop`. Until
step 8, visitors see at most a page that says "Coming soon".

### 1. Tools and names

You need Node, `gh` and `jq`, and `palmcircuit.com` as an active domain in your Cloudflare account.

```bash
npm ci
gh auth login
gh repo set-default jcsqxv/fair-share-web
```

Choose a name for the Worker: small letters, digits and dashes. Get the account ID in the
[Cloudflare dashboard](https://dash.cloudflare.com): press Cmd-K, type `Copy account ID` and choose it. Add both to
`~/.fairshare-hosting`, which you made for the API:

```bash
WEB_APP=                       # the web app's Worker at Cloudflare
export CLOUDFLARE_ACCOUNT_ID=
```

Load it now, and again in every new terminal:

```bash
source ~/.fairshare-hosting
```

**Check:** this shows both values:

```bash
echo "$WEB_APP $CLOUDFLARE_ACCOUNT_ID"
```

### 2. The Worker

The token in step 5 is for this one Worker, so the Worker has to exist first. This signs you in through the browser,
and makes it with a page that says "Coming soon":

```bash
npx wrangler login
mkdir -p ~/fairshare-placeholder
echo '<!doctype html><title>FairShare</title><p>Coming soon' > ~/fairshare-placeholder/index.html
npx wrangler deploy --config hosting/wrangler.jsonc --name "$WEB_APP" --assets ~/fairshare-placeholder
```

**Check:** this shows one version, at 100%:

```bash
npx wrangler deployments status --config hosting/wrangler.jsonc --name "$WEB_APP"
```

### 3. The address

1. In the dashboard, open `palmcircuit.com` > **DNS** > **Records**. If there is a record for `fairshare`, look at
   what it is for, and remove it if nothing uses it. Leave `fairshare-api` and `fairshare-auth` alone.
2. Open **Workers & Pages** > your Worker > **Settings** > **Domains & Routes** > **Add** > **Custom Domain**. Enter
   `fairshare.palmcircuit.com` and select **Add Custom Domain**. Cloudflare adds the DNS record and the certificate.

**Check:** after a few minutes this shows the "Coming soon" page:

```bash
curl -fsS https://fairshare.palmcircuit.com/
```

### 4. The settings of the domain

These are in the dashboard and hold for all of `palmcircuit.com`. The API and Keycloak don't go through
Cloudflare's proxy, so they don't notice.

1. `palmcircuit.com` > **SSL/TLS** > **Edge Certificates**: turn **Always Use HTTPS** on.
2. **Web Analytics**: if `palmcircuit.com` is listed, select **Manage site** > **Disable**. Cloudflare may have turned
   it on by itself. It adds a script to the pages of the domain. The app's page asks Cloudflare not to change it
   (`no-transform`), and the content policy blocks what is added anyway.
3. `palmcircuit.com` > **Security Settings**, filtered by **Bot traffic**: turn **Bot fight mode** off. It can
   refuse the check after a deploy, which would then go back to the version before.

**Check:** the first command answers `301` and the `https` address, and the second shows `0`:

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://fairshare.palmcircuit.com/
curl -s https://fairshare.palmcircuit.com/ | grep -c '<script'
```

### 5. The token

In the dashboard, open **Manage account** > **Account API tokens** > **Create token**. This needs the role Super
Administrator, which you have in your own account.

1. Name it `fairshare-web deploy`.
2. Add one policy, with the scope **Specified Workers**, and choose only your Worker.
3. Under **Individual Workers**, choose **Editor**. Add nothing else: no other account permission, and none for a
   domain. The address from step 3 stays as it is with every deploy.
4. Set **Token expiration** to **1 year**, and put a reminder in your calendar.
5. **Continue to summary** > **Create token**. It is shown once: save it in your password manager.

**Check:** deploy the "Coming soon" page again, this time with the token. The first line waits for it: paste it and
press Enter. Nothing shows, and it doesn't end up in the shell history.

```bash
read -rs CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN
npx wrangler deploy --config hosting/wrangler.jsonc --name "$WEB_APP" --assets ~/fairshare-placeholder
npx wrangler deployments status --config hosting/wrangler.jsonc --name "$WEB_APP"
unset CLOUDFLARE_API_TOKEN
```

The deploy works, and the status shows a new version at 100%.

If Cloudflare refuses the token (`Authentication error`), a deploy needs more than this level gives. Then delete the
token and make one with an account policy that has only **Workers Scripts**: **Edit**. That one can change every
Worker in the account, so use it only if the narrow one doesn't work.

Afterwards take back the wide rights that step 2 gave your computer, and remove the page:

```bash
npx wrangler logout
rm -r ~/fairshare-placeholder
```

### 6. The secrets at GitHub

They go into the environment `production`, which only `main` can use. A pull request can't. Create it **before** you
add a secret: GitHub makes a missing environment by itself when a workflow names it, and then without this limit.

```bash
echo '{"deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}' \
  | gh api -X PUT "repos/{owner}/{repo}/environments/production" --input - --silent
gh api -X POST "repos/{owner}/{repo}/environments/production/deployment-branch-policies" \
  -f name=main -f type=branch --silent
```

**Check:** this shows `main` and nothing else:

```bash
gh api "repos/{owner}/{repo}/environments/production/deployment-branch-policies" --jq '.branch_policies[].name'
```

Then the secrets. The last command asks for the token and doesn't show it:

```bash
printf %s "$WEB_APP" | gh secret set CLOUDFLARE_APP --env production
printf %s "$CLOUDFLARE_ACCOUNT_ID" | gh secret set CLOUDFLARE_ACCOUNT_ID --env production
gh secret set CLOUDFLARE_API_TOKEN --env production
```

**Check:** the first command shows three names, and the second none of them:

```bash
gh secret list --env production
gh secret list
```

### 7. The API and Keycloak

Both must be online and accept the web app's address.

**Check:** the first command shows `access-control-allow-origin: https://fairshare.palmcircuit.com`, and the second
`200`. A `400` means that Keycloak doesn't know the address: see the client `fairshare-api` in its admin console.

```bash
curl -s -o /dev/null -D - -X OPTIONS https://fairshare-api.palmcircuit.com/api/v1/account \
  -H 'Origin: https://fairshare.palmcircuit.com' -H 'Access-Control-Request-Method: GET' \
  | grep -i '^access-control-allow-origin'
curl -s -o /dev/null -w '%{http_code}\n' -G \
  https://fairshare-auth.palmcircuit.com/realms/fairshare/protocol/openid-connect/auth \
  -d client_id=fairshare-api -d response_type=code -d scope=openid \
  -d code_challenge="$(openssl rand -hex 32)" -d code_challenge_method=S256 \
  --data-urlencode redirect_uri=https://fairshare.palmcircuit.com/auth/callback
```

### 8. The first release

```bash
gh variable set HOSTING_ENABLED --body true
```

From now on a merge into `main` goes online. Make the first [release](#releases).

**Check:** the runs **CI** and **Deploy** on `main` are green, and both commands show the same commit:

```bash
curl -fsS https://fairshare.palmcircuit.com/version.txt
gh api "repos/{owner}/{repo}/commits/main" --jq .sha
```

### 9. Try it

1. **The headers.** The first command shows `content-security-policy`, `strict-transport-security`,
   `referrer-policy` and `x-robots-tag`, among others. The second answers `404`.

   ```bash
   curl -sI https://fairshare.palmcircuit.com/
   curl -s -o /dev/null -w '%{http_code}\n' https://fairshare.palmcircuit.com/assets/missing.js
   ```

2. **The whole way.** On a computer and on a phone: sign up, sign in, add an expense with a photo, open the photo,
   and sign out. On the computer, keep the browser's console open: it must show nothing that was blocked. Try
   Chrome and Safari or Firefox.
3. **An invite.** Send yourself an invite link in WhatsApp. It shows a preview with a picture, and opens on a phone
   that has never seen the app.
4. **A release.** After the next release, reload the app: it shows the new version.

## Secrets

All three are in the GitHub environment `production`.

| Name                    | Where you get it                                                              |
| ----------------------- | ----------------------------------------------------------------------------- |
| `CLOUDFLARE_APP`        | You chose it: `~/.fairshare-hosting`                                          |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare: Cmd-K > `Copy account ID`                                         |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare: Manage account > Account API tokens, as in [step 5](#5-the-token) |

GitHub also has the variable `HOSTING_ENABLED`, which isn't secret.

To replace the token, make a new one as in step 5, run `gh secret set CLOUDFLARE_API_TOKEN --env production`, and delete
the old one at Cloudflare.

## Releases

**When the API changed too, release the API first.** Wait until its deploy is green, then release the web app. The
other way round, the new web app would call things that the API doesn't have yet.

A release is a pull request from `develop` into `main`:

```bash
gh pr create --base main --head develop --title "Release $(date +%F)" --body "What changed for testers"
gh pr checks --watch develop
gh pr merge develop --merge
```

Always merge it with a merge commit (`--merge`), never squashed or rebased. Otherwise the branches no longer share
their history, and the next release shows old changes again. Don't delete a branch when GitHub offers it.

After the merge, CI runs for that commit on `main`. Once it has passed, **Deploy** builds the app, puts it online and
checks the public address. If that doesn't serve the new commit, the version before comes back and the run fails.
If only CI failed and passes when you run it again, run **Deploy** again too. A change to documents alone deploys
nothing.

**Check:** the run is green, and `version.txt` shows the commit, as in [step 8](#8-the-first-release):

```bash
gh run list --branch main --workflow Deploy --limit 1
curl -fsS https://fairshare.palmcircuit.com/version.txt
```

Someone who has the app open can go on. If a page's old file is gone, the app loads the new version by itself.

## Going back to an older version

A deploy that doesn't work goes back by itself. To go back later by hand, use the dashboard: **Workers & Pages** >
your Worker > **Deployments** > the three dots next to the version > **Rollback**. The message of each version is its
commit.

Or in the terminal:

```bash
source ~/.fairshare-hosting
npx wrangler login
npx wrangler deployments list --config hosting/wrangler.jsonc --name "$WEB_APP"
npx wrangler rollback THE-VERSION-ID --config hosting/wrangler.jsonc --name "$WEB_APP"
npx wrangler logout
```

**Check:** `curl -fsS https://fairshare.palmcircuit.com/version.txt` shows the older commit.

- **The next release puts the newest version online again.** Fix or revert the problem on `develop` before it.
- An older web app must still fit the API that is online. If you go back with both, go back with the web app first.
- Cloudflare offers the 100 newest versions. For an older one, revert the change and make a release.

## Letting search engines in

At launch, set `HIDE_FROM_SEARCH=false` in `hosting/production.env` and make a release.

**Check:** this shows nothing:

```bash
curl -sI https://fairshare.palmcircuit.com/ | grep -i x-robots-tag
```

## Moving to another domain

1. Set up the new addresses of the API and Keycloak with the guide in `fair-share-api`.
2. Add the new address to the Worker, as in [step 3](#3-the-address), and check the domain's settings, as in
   [step 4](#4-the-settings-of-the-domain). Leave the old address in place.
3. Change the addresses in `hosting/production.env` and make a release. The content policy follows by itself.
4. **Check** as in [step 9](#9-try-it). Later, remove the old address from the Worker.

## Looking after it

- **A failed deploy** only shows Cloudflare's error codes, because the log is public. To see the messages, run the
  script on your computer, from a clean and up-to-date `main`. This deploys if it works:

  ```bash
  source ~/.fairshare-hosting
  npm ci
  (set -a; . hosting/production.env; COMMIT="$(git rev-parse HEAD)" npm run build)
  read -rs CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN
  CLOUDFLARE_APP="$WEB_APP" SHOW_ERRORS=true hosting/deploy.sh
  unset CLOUDFLARE_API_TOKEN
  ```

- **The token ends** after a year. Replace it before that, as under [Secrets](#secrets).
- **Limits:** files are free. Opening a link to a page inside the app, such as a group or an invite, runs the Worker,
  and the free plan allows 100,000 of those a day.
- **No logs:** the Worker keeps none, because addresses can hold the codes of invites. Leave it that way in the
  dashboard too.
- **To pause deploys:** `gh variable set HOSTING_ENABLED --body false`. What is online stays online.
