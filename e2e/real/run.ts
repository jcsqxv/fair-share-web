import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { connect } from 'node:net'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'

// Runs the tests that need the real API. Starts it only after asking, and
// never stops it.

const apiFolder = resolve(process.env.FAIR_SHARE_API_DIR ?? '../fair-share-api')
const start = ['compose', '--profile', 'app', 'up', '-d', '--build', '--wait']

const answers = (url: string) =>
  fetch(url, { signal: AbortSignal.timeout(5000) }).then(
    ({ ok }) => ok,
    () => false,
  )

const isRunning = async () => {
  const both = await Promise.all([
    answers('http://localhost:8186/actuator/health'),
    answers('http://localhost:8080/realms/fairshare-dev'),
  ])
  return both.every(Boolean)
}

const isTaken = (port: number) =>
  new Promise<boolean>((done) => {
    const socket = connect({ port, host: '127.0.0.1' })
    socket.once('connect', () => {
      socket.destroy()
      done(true)
    })
    socket.once('error', () => done(false))
  })

async function startBackend(): Promise<boolean> {
  console.log('The API and Keycloak aren’t both running.')
  for (const port of [8080, 5432]) {
    const state = (await isTaken(port)) ? 'taken' : 'free'
    console.log(`  Port ${port} is ${state}.`)
  }
  if (!existsSync(resolve(apiFolder, 'compose.yaml'))) {
    console.log(
      `There is no fair-share-api in ${apiFolder}. Set FAIR_SHARE_API_DIR to its folder, or start it yourself.`,
    )
    return false
  }
  if (!process.stdin.isTTY) {
    console.log('Start it, then run this again.')
    return false
  }
  console.log(`This would run, in ${apiFolder}:\n  docker ${start.join(' ')}`)
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const answer = await terminal.question('Start it? It stays up. [y/N] ')
  terminal.close()
  if (!/^y(es)?$/i.test(answer.trim())) return false
  const { status } = spawnSync('docker', start, {
    cwd: apiFolder,
    stdio: 'inherit',
  })
  return status === 0 && (await isRunning())
}

if ((await isRunning()) || (await startBackend())) {
  const { status } = spawnSync(
    'npx',
    [
      'playwright',
      'test',
      '--config=playwright.real.config.ts',
      ...process.argv.slice(2),
    ],
    { stdio: 'inherit' },
  )
  process.exitCode = status ?? 1
} else {
  console.log('Nothing was tested.')
  process.exitCode = 1
}
