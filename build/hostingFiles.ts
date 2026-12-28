import { createHash } from 'node:crypto'
import { loadEnv, type Plugin } from 'vite'

/** Cloudflare ignores a line that is longer. */
const LONGEST_LINE = 2000

const hashOf = (text: string) =>
  `'sha256-${createHash('sha256').update(text).digest('base64')}'`

/** What a page has of scripts of its own, as the browser counts their text. */
function inlineScripts(html: string): string[] {
  const scripts = html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)
  return [...scripts]
    .filter(([, attributes]) => !/\ssrc\s*=/i.test(attributes!))
    .map(([, , text]) => text!.replace(/\r\n?/g, '\n'))
}

/** What the browser may load, run and connect to. */
function contentPolicy(html: string, connectTo: string[]): string {
  const rules: Record<string, string[]> = {
    'default-src': ["'none'"],
    'script-src': ["'self'", ...inlineScripts(html).map(hashOf)],
    // Radix keeps the page still behind a dialog with a style that it writes
    // on the spot, for the width of the scroll bar. That has no fixed hash.
    'style-src': ["'self'", "'unsafe-inline'"],
    'font-src': ["'self'"],
    // Photos: from their storage, and chosen ones before they are sent.
    'img-src': ["'self'", 'blob:', 'https://*.r2.cloudflarestorage.com'],
    'connect-src': [...new Set(connectTo)],
    'manifest-src': ["'self'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
    'frame-ancestors': ["'none'"],
  }
  return Object.entries(rules)
    .map(([name, sources]) =>
      [name, ...(sources.length ? sources : ["'none'"])].join(' '),
    )
    .join('; ')
}

/** The headers of the files, in the form in which Cloudflare reads them. */
function headersFile(policy: string, hideFromSearch: boolean): string {
  const lines = [
    '/*',
    `  Content-Security-Policy: ${policy}`,
    // For this host only: others on the domain decide for themselves.
    '  Strict-Transport-Security: max-age=31536000',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    // The address of an invite holds its code.
    '  Referrer-Policy: no-referrer',
    '  Permissions-Policy: camera=(), display-capture=(), geolocation=(), microphone=(), payment=(), usb=()',
    ...(hideFromSearch ? ['  X-Robots-Tag: noindex'] : []),
    // Keeps Cloudflare from adding scripts to the page, which the policy would
    // block. The Worker asks for this address too.
    '/',
    '  Cache-Control: public, max-age=0, must-revalidate, no-transform',
    // Their names change with what is in them. Cloudflare has browsers check
    // everything else each time.
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
  ]
  const tooLong = lines.find((line) => line.length > LONGEST_LINE)
  if (tooLong) throw new Error(`Too long for a header: ${tooLong}`)
  return `${lines.join('\n')}\n`
}

/**
 * Adds what the host needs to the built app: `_headers`, worked out from the
 * finished index.html, and `version.txt` with the commit, if `COMMIT` is set.
 */
export function hostingFiles(): Plugin {
  let env: Record<string, string>
  return {
    name: 'hosting-files',
    enforce: 'post',
    apply: 'build',
    configResolved({ mode, envDir, root }) {
      env = loadEnv(mode, envDir || root, '')
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const page = bundle['index.html']
        if (page?.type !== 'asset') throw new Error('No index.html was built')
        const policy = contentPolicy(
          Buffer.from(page.source).toString(),
          [env.VITE_API_URL, env.VITE_OIDC_AUTHORITY]
            .filter((address) => address !== undefined && address !== '')
            .map((address) => new URL(address!).origin),
        )
        const add = (fileName: string, source: string) =>
          this.emitFile({ type: 'asset', fileName, source })
        // Hidden unless told otherwise, so that forgetting it lists nothing.
        add('_headers', headersFile(policy, env.HIDE_FROM_SEARCH !== 'false'))
        if (env.COMMIT) add('version.txt', `${env.COMMIT}\n`)
      },
    },
  }
}
