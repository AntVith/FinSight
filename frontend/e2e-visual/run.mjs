// Visual verification harness: real Vite dev server, real chromium, every /api call mocked.
// Usage (from frontend/): npm run shots -- [--only <substring>] [--viewports 1280,390] [--out <dir>]
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

import {
  FAKE_ACCESS_TOKEN,
  FAKE_REFRESH_TOKEN,
  FAKE_USER,
  FROZEN_NOW_ISO,
  buildScenarioData,
  resolveApiCall,
} from './fixtures.mjs'
import { scenarios } from './scenarios.mjs'

const MOCK_API_HOST = 'api.mock.test'
const FALLBACK_CHROMIUM = '/opt/pw-browsers/chromium'
const here = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(here, '..')

const readArg = (flag) => {
  const index = process.argv.indexOf(flag)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const PORT = Number(readArg('--port') ?? process.env.SHOTS_PORT ?? 5199)
const APP_ORIGIN = `http://localhost:${PORT}`
const onlyFilter = readArg('--only')
const viewportOverride = readArg('--viewports')
  ?.split(',')
  .map((width) => Number(width.trim()))
  .filter((width) => Number.isFinite(width) && width > 0)
const outDir = path.resolve(readArg('--out') ?? path.join(here, 'out'))

let devServer = null

const killServerGroup = (signal) => {
  if (!devServer || devServer.pid === undefined) return
  try {
    // Negative pid signals the process group created for this child only.
    process.kill(-devServer.pid, signal)
  } catch {
    // Already gone.
  }
}

const stopDevServer = async () => {
  if (!devServer) return
  const exitedPromise = new Promise((resolve) => {
    if (devServer.exitCode !== null) resolve()
    else devServer.once('exit', resolve)
  })
  killServerGroup('SIGTERM')
  await Promise.race([exitedPromise, new Promise((resolve) => setTimeout(resolve, 3000))])
  // Vite may outlive npm; make sure the whole group we created is gone.
  killServerGroup('SIGKILL')
  devServer = null
}

process.on('exit', () => killServerGroup('SIGKILL'))
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopDevServer().finally(() => process.exit(130))
  })
}

const portIsInUse = (host) =>
  new Promise((resolve) => {
    const socket = net.connect({ host, port: PORT })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })

const startDevServer = async () => {
  if ((await portIsInUse('127.0.0.1')) || (await portIsInUse('::1'))) {
    throw new Error(`port ${PORT} is already in use; stop that process or pass --port <free port>`)
  }
  devServer = spawn('npm', ['run', 'dev', '--', '--port', String(PORT), '--strictPort'], {
    cwd: frontendDir,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      VITE_API_URL: `http://${MOCK_API_HOST}`,
      VITE_DEMO_EMAIL: 'demo@example.test',
      VITE_DEMO_PASSWORD: 'fake-demo-password',
    },
  })
  let exited = false
  let serverLog = ''
  const collect = (chunk) => {
    serverLog = (serverLog + chunk).slice(-2000)
  }
  devServer.stdout.on('data', collect)
  devServer.stderr.on('data', collect)
  devServer.on('exit', () => {
    exited = true
  })

  const deadline = Date.now() + 60000
  while (Date.now() < deadline) {
    if (exited) throw new Error(`dev server exited early (port ${PORT} busy?):\n${serverLog}`)
    try {
      const response = await fetch(`${APP_ORIGIN}/`)
      if (response.ok) {
        if (exited || devServer.exitCode !== null) throw new Error('dev server exited right after start')
        return
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('dev server exited')) throw error
      // Not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(`dev server not ready within 60s:\n${serverLog}`)
}

const launchBrowser = async () => {
  try {
    return await chromium.launch()
  } catch (error) {
    if (!existsSync(FALLBACK_CHROMIUM)) throw error
    return chromium.launch({ executablePath: FALLBACK_CHROMIUM })
  }
}

const isLocalUrl = (url) =>
  url.protocol === 'data:' ||
  url.protocol === 'blob:' ||
  url.protocol === 'about:' ||
  ['localhost', '127.0.0.1'].includes(url.hostname)

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization,content-type',
  'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
}

const runScenario = async (browser, scenario, viewportWidth) => {
  const problems = []
  const context = await browser.newContext({
    viewport: { width: viewportWidth, height: viewportWidth >= 1000 ? 800 : 844 },
  })
  const page = await context.newPage()
  const data = buildScenarioData(scenario.data)
  let inFlight = 0

  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (isLocalUrl(url)) return route.continue()
    problems.push(`external request blocked: ${url.origin}`)
    return route.abort()
  })

  await page.route(
    (url) => url.hostname === MOCK_API_HOST,
    async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (request.method() === 'OPTIONS') {
        return route.fulfill({ status: 204, headers: CORS_HEADERS })
      }
      const resolved = resolveApiCall(data, request.method(), url.pathname, url.searchParams)
      if (!resolved) {
        problems.push(`unmocked API request: ${request.method()} ${url.pathname}`)
        return route.fulfill({ status: 404, headers: CORS_HEADERS, json: { error: 'unmocked' } })
      }
      inFlight += 1
      try {
        if (resolved.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, resolved.delayMs))
        return await route.fulfill({
          status: resolved.status,
          headers: CORS_HEADERS,
          ...(resolved.body === null ? {} : { json: resolved.body }),
        })
      } catch {
        // Page closed while a deliberately slow response was pending.
      } finally {
        inFlight -= 1
      }
    }
  )

  const consoleErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('requestfailed', (request) => {
    const url = new URL(request.url())
    if (isLocalUrl(url) || url.hostname === MOCK_API_HOST) {
      const reason = request.failure()?.errorText ?? 'failed'
      if (!reason.includes('ERR_ABORTED')) problems.push(`request failed: ${url.pathname} (${reason})`)
    }
  })

  const authenticated = scenario.authenticated ?? /^\/(dashboard|connect|account)/.test(scenario.path)
  await page.addInitScript(
    ({ theme, auth, tokens }) => {
      localStorage.setItem('finsight_theme', theme)
      if (auth) {
        sessionStorage.setItem('finsight_access_token', tokens.access)
        sessionStorage.setItem('finsight_refresh_token', tokens.refresh)
        sessionStorage.setItem('finsight_user_snapshot', JSON.stringify(tokens.user))
      }
    },
    {
      theme: scenario.theme ?? 'light',
      auth: authenticated,
      tokens: { access: FAKE_ACCESS_TOKEN, refresh: FAKE_REFRESH_TOKEN, user: FAKE_USER },
    }
  )
  await page.clock.setFixedTime(new Date(FROZEN_NOW_ISO))

  if (scenario.before) await scenario.before(page)
  await page.goto(`${APP_ORIGIN}${scenario.path}`, { waitUntil: 'load' })

  if (scenario.allowPending) {
    await page.waitForTimeout(800)
  } else {
    const settleDeadline = Date.now() + 15000
    await page.waitForTimeout(300)
    while (inFlight > 0 && Date.now() < settleDeadline) await page.waitForTimeout(100)
    await page.waitForTimeout(500)
  }
  if (scenario.after) await scenario.after(page)

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  )
  if (hasOverflow) problems.push('horizontal overflow')
  if (!scenario.expectConsoleErrors) {
    for (const text of consoleErrors) problems.push(`console error: ${text.slice(0, 160)}`)
  }

  const shotPath = path.join(outDir, `${scenario.name}-${viewportWidth}.png`)
  await page.screenshot({ path: shotPath, fullPage: !scenario.viewportOnly })
  await context.close()
  return { problems, shotPath }
}

const main = async () => {
  mkdirSync(outDir, { recursive: true })
  const selected = scenarios.filter((scenario) => !onlyFilter || scenario.name.includes(onlyFilter))
  if (selected.length === 0) throw new Error(`no scenario matches --only ${onlyFilter}`)

  await startDevServer()
  const browser = await launchBrowser()
  const results = []
  try {
    for (const scenario of selected) {
      for (const width of viewportOverride?.length ? viewportOverride : scenario.viewports) {
        let outcome
        try {
          outcome = await runScenario(browser, scenario, width)
        } catch (error) {
          outcome = { problems: [`harness error: ${error.message}`], shotPath: '' }
        }
        results.push({ name: scenario.name, width, ...outcome })
      }
    }
  } finally {
    await browser.close()
  }

  console.log('\nscenario'.padEnd(36) + 'viewport  result')
  for (const result of results) {
    const verdict = result.problems.length === 0 ? 'ok' : `FAIL (${result.problems.length})`
    console.log(`${result.name.padEnd(35)} ${String(result.width).padEnd(9)} ${verdict}`)
    for (const problem of result.problems) console.log(`    - ${problem}`)
  }
  console.log(`\nscreenshots: ${outDir}`)
  return results.every((result) => result.problems.length === 0) ? 0 : 1
}

main()
  .then(async (code) => {
    await stopDevServer()
    process.exit(code)
  })
  .catch(async (error) => {
    console.error(error.message)
    await stopDevServer()
    process.exit(1)
  })
