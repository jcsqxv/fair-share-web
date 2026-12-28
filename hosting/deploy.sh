#!/usr/bin/env bash
# Puts dist/, built from the checked-out commit, online at Cloudflare. Afterwards it checks the public address,
# and goes back to the version before if that doesn't serve this commit.
#   CLOUDFLARE_APP=... CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... hosting/deploy.sh
#
# On GitHub its log is public. What Wrangler says can hold names and email addresses, so only its error codes are
# shown; on your own computer, SHOW_ERRORS=true shows all of it.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${CLOUDFLARE_APP:?}" "${CLOUDFLARE_ACCOUNT_ID:?}" "${CLOUDFLARE_API_TOKEN:?}"
url="$(sed -n 's/^VITE_PUBLIC_URL=//p' hosting/production.env)"
commit="$(git rev-parse HEAD)"
said="$(mktemp)"
trap 'rm -f "$said"' EXIT

stop() {
  echo "::error::$1"
  exit 1
}

# What it answers goes to the output, and what it says to a file
wrangler() {
  if npx --no-install wrangler "$@" --config hosting/wrangler.jsonc --name "$CLOUDFLARE_APP" 2> "$said"; then
    return 0
  fi
  if [ "${SHOW_ERRORS:-}" = true ]; then
    cat "$said" >&2
  else
    { grep -oE '\[code: [0-9]+\]' "$said" || echo "Wrangler gave no error code"; } | sort -u >&2
  fi
  return 1
}

get() { curl -fsS --max-time 10 --retry 2 "$url$1" 2> /dev/null; }
# The commit that is online, or nothing if the site doesn't say
online() { get /version.txt | grep -xE '[0-9a-f]{40}' || true; }

# Whether the public address serves this commit: the app at any address, and no app for a missing file
serves_commit() {
  local page missing
  [ "$(online)" = "$commit" ] || return 1
  page="$(get /groups/check)" || return 1
  [[ "$page" == *"$script"* ]] || return 1
  get "$script" > /dev/null || return 1
  missing="$(curl -s --max-time 10 -o /dev/null -w '%{http_code}' "$url/assets/missing.js")" || return 1
  [ "$missing" = 404 ]
}

# until_true COMMAND: tries for about two minutes, as the change takes a moment to reach every place
until_true() {
  local try
  for try in $(seq "${TRIES:-24}"); do
    if "$1"; then return 0; fi
    sleep "${RETRY_SECONDS:-5}"
  done
  return 1
}

[ "$(cat dist/version.txt)" = "$commit" ] || stop "dist/ wasn't built from $commit"
script="$(grep -oE '/assets/[^"]+\.js' dist/index.html | head -n 1)"
[ -n "$script" ] || stop "dist/index.html has no script"

before="$(online)"
# A run that waited longer than the one after it must not bring the older version back
if [ -n "$before" ] && git cat-file -e "$before^{commit}" 2> /dev/null &&
  git merge-base --is-ancestor "$commit" "$before"; then
  echo "$before is online already, which is this commit or a newer one"
  exit
fi

status="$(wrangler deployments status --json)" || stop "Cloudflare doesn't say what is online"
previous="$(jq -r '.versions[] | select(.percentage == 100) | .version_id' <<< "$status")"
[ -n "$previous" ] || stop "There is no version to go back to, so nothing is deployed"

if wrangler deploy --message "$commit" > /dev/null && until_true serves_commit; then
  echo "$url now serves $commit"
  exit
fi

echo "::error::$url doesn't serve $commit"
is_back() { get / > /dev/null && [ "$(online)" = "$before" ]; }
if wrangler rollback "$previous" --yes --message "$commit didn't work" > /dev/null && until_true is_back; then
  stop "The version before is back: ${before:-one that doesn\'t name its commit}"
fi
stop "Going back to the version before failed too"
