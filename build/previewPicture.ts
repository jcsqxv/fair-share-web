import { loadEnv, type Plugin } from 'vite'

/**
 * Adds the picture to the preview of a shared link. Messaging apps only take a
 * full address for it, so without `VITE_PUBLIC_URL` it is left out.
 */
export function previewPicture(): Plugin {
  let address: string | undefined
  return {
    name: 'preview-picture',
    configResolved({ mode, envDir, root }) {
      address = loadEnv(mode, envDir || root).VITE_PUBLIC_URL
    },
    transformIndexHtml() {
      if (!address) return
      const picture = new URL('/preview.png', address).href
      const meta = (attrs: Record<string, string>) => ({
        tag: 'meta',
        injectTo: 'head' as const,
        attrs,
      })
      return [
        meta({ property: 'og:image', content: picture }),
        meta({ property: 'og:image:width', content: '1200' }),
        meta({ property: 'og:image:height', content: '630' }),
        meta({
          property: 'og:image:alt',
          content: 'FairShare: share costs, end up square.',
        }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
      ]
    },
  }
}
