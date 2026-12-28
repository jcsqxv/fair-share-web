import type { Plugin } from 'vite'

// The pages people open the app at. Their code would otherwise be asked for
// only after the app's own has run, which is one more wait.
const shell = ['src/app/SignedIn.tsx', 'src/money/RequireCurrencies.tsx']
const home = ['src/groups/GroupsPage.tsx']
const group = ['src/groups/GroupLayout.tsx', 'src/groups/GroupHomePage.tsx']

/**
 * Has index.html fetch those alongside the app for someone who is signed in,
 * and nothing extra for anyone else.
 */
export function preloadSignedIn(): Plugin {
  return {
    name: 'preload-signed-in',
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
  const wanted = [...shell]
  if (isBack || path === '/') wanted.push(...home)
  if (isBack || path.startsWith('/groups/')) wanted.push(...group)
  for (const href of new Set(wanted)) {
    const link = document.createElement('link')
    Object.assign(link, { rel: 'modulepreload', crossOrigin: '', href })
    document.head.append(link)
  }
})()`,
          },
        ]
      },
    },
  }
}
