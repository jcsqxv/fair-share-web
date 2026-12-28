/** Cloudflare's own server for the built files. */
type Files = { fetch(request: Request): Promise<Response> }

/**
 * Answers what no built file answers; Cloudflare serves those by itself. The
 * headers in `_headers` come with the app here, and not with the 404.
 */
export default {
  async fetch(request: Request, { FILES }: { FILES: Files }) {
    const { pathname } = new URL(request.url)
    // From before a release. With the app in its place, the browser would keep
    // that for a year, and the app wouldn't notice that its file is gone.
    if (pathname.startsWith('/assets/')) {
      return new Response('Not found', {
        status: 404,
        headers: {
          'Cache-Control': 'no-store',
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    // A page of the app, which knows its own addresses.
    return FILES.fetch(new Request(new URL('/', request.url), request))
  },
}
