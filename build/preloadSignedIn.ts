import { loadEnv, type Plugin } from 'vite'

// The pages people open the app at. Their code would otherwise be asked for
// only after the app's own has run, which is one more wait.
const shell = ['src/app/SignedIn.tsx', 'src/money/RequireCurrencies.tsx']
const home = ['src/groups/GroupsPage.tsx']
const group = ['src/groups/GroupLayout.tsx', 'src/groups/GroupHomePage.tsx']

/**
 * Has index.html fetch those alongside the app for someone who is signed in,
 * and connect to the API, whose first answer would otherwise wait for that.
 * Nothing extra for anyone else.
 */
export function preloadSignedIn(): Plugin {
  let api: string
  return {
    name: 'preload-signed-in',
    configResolved({ mode, envDir, root }) {
      const { VITE_API_URL } = loadEnv(mode, envDir || root)
      api = VITE_API_URL ? new URL(VITE_API_URL).origin : ''
    },
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        if (!bundle) return
        const chunks = Object.values(bundle).filter((o) => o.type === 'chunk')
        const files = (modules: string[]) => {
          const found = new Set<string>()
          const add = (name: string) => {
            const chunk = chunks.find(({ fileName }) => fileName === name)
            // The entry and what it needs are on their way already.
            if (!chunk || chunk.isEntry || found.has(name)) return
            found.add(name)
            chunk.imports.forEach(add)
          }
          for (const module of modules) {
            const chunk = chunks.find(({ facadeModuleId }) =>
              facadeModuleId?.endsWith(module),
            )
            if (!chunk) throw new Error(`No chunk for ${module}`)
            add(chunk.fileName)
          }
          return [...found].map((name) => `/${name}`)
        }
        const lists = JSON.stringify([files(shell), files(home), files(group)])
        return [
          {
            tag: 'script',
            injectTo: 'head',
            children: `;(() => {
  const [shell, home, group] = ${lists}
  const path = location.pathname
  const isBack = path === '/auth/callback'
  try {
    if (!isBack && !Object.keys(sessionStorage).some((key) => key.startsWith('oidc.user:'))) return
  } catch {
    return
  }
  const add = (link) =>
    document.head.append(Object.assign(document.createElement('link'), link))
  const api = ${JSON.stringify(api)}
  if (api) add({ rel: 'preconnect', crossOrigin: 'anonymous', href: api })
  const wanted = [...shell]
  if (isBack || path === '/') wanted.push(...home)
  if (isBack || path.startsWith('/groups/')) wanted.push(...group)
  for (const href of new Set(wanted))
    add({ rel: 'modulepreload', crossOrigin: '', href })
})()`,
          },
        ]
      },
    },
  }
}
