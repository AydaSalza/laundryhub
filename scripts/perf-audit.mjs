/**
 * Audit Lighthouse halaman yang butuh login.
 *
 * Dipakai untuk membandingkan sebelum dan sesudah perubahan performa dengan cara
 * yang sama: satu sesi Chrome, login sekali, lalu N run berurutan pada URL yang
 * sama. Angka yang dilaporkan adalah median, bukan run terbaik.
 *
 * Contoh:
 *   npm run perf -- --path /app --email owner@laundryhub.demo --password 'LaundryHub123!'
 *   npm run perf -- --path /app --email owner@laundryhub.demo --password '...' --desktop
 *
 * Prasyarat: server produksi sudah jalan di --base (default http://localhost:3000).
 *
 * Opsi lain: --desktop, --save-assets (menyimpan trace untuk analisis).
 */

import fs from 'node:fs'
import path from 'node:path'

import * as chromeLauncher from 'chrome-launcher'
import lighthouse from 'lighthouse'
import puppeteer from 'puppeteer-core'

import desktopConfig from 'lighthouse/core/config/desktop-config.js'

function readArgs(argv) {
  const args = { runs: 3, base: 'http://localhost:3000', out: '.lighthouse' }

  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index]
    const next = argv[index + 1]

    if (key === '--desktop' || key === '--save-assets') {
      args[key.slice(2)] = true
      continue
    }

    if (key.startsWith('--')) {
      args[key.slice(2)] = next
      index += 1
    }
  }

  return args
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

function seconds(value) {
  return `${(value / 1000).toFixed(2)} s`
}

async function login({ browserURL, base, email, password }) {
  if (!email || !password) {
    throw new Error('--email dan --password wajib diisi untuk halaman ber-sesi.')
  }

  const browser = await puppeteer.connect({ browserURL })
  const page = await browser.newPage()

  try {
    await page.setViewport({ width: 1440, height: 900 })
    await page.goto(`${base}/login`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await page.waitForSelector('input[type="email"]', { timeout: 30_000 })
    await page.type('input[type="email"]', email, { delay: 12 })
    await page.type('input[type="password"]', password, { delay: 12 })
    await page.click('button[type="submit"]')
    await page.waitForFunction(() => location.pathname.startsWith('/app'), { timeout: 60_000 })
    await page.waitForNetworkIdle({ idleTime: 1500, timeout: 60_000 }).catch(() => {})

    const cookies = await page.cookies()
    const header = cookies
      .filter((cookie) => cookie.domain === 'localhost' || cookie.domain.endsWith('localhost'))
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join('; ')

    return `Cookie: ${header}`
  } finally {
    await page.close()
    browser.disconnect()
  }
}

const args = readArgs(process.argv.slice(2))
const url = new URL(args.path ?? '/', args.base).toString()
const runs = Number(args.runs) || 3
const outDir = path.resolve(args.out)

const chrome = await chromeLauncher.launch({
  chromeFlags: ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-dev-shm-usage'],
  logLevel: 'silent',
})

try {
  const browserURL = `http://127.0.0.1:${chrome.port}`
  const cookieHeader = args.email ? await login({ browserURL, base: args.base, email: args.email, password: args.password }) : null

  fs.mkdirSync(outDir, { recursive: true })

  const results = []

  for (let run = 1; run <= runs; run += 1) {
    const runnerResult = await lighthouse(url, {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      saveAssets: Boolean(args['save-assets']),
      onlyCategories: ['performance', 'accessibility'],
      extraHeaders: cookieHeader ? { Cookie: cookieHeader.replace('Cookie: ', '') } : undefined,
      ...(args.desktop
        ? {
            formFactor: desktopConfig.settings.formFactor,
            screenEmulation: desktopConfig.settings.screenEmulation,
            throttling: desktopConfig.settings.throttling,
          }
        : {}),
    })

    const report = runnerResult.lhr
    const audit = report.audits
    const row = {
      run,
      performance: Math.round(report.categories.performance.score * 100),
      accessibility: Math.round(report.categories.accessibility.score * 100),
      lcp: audit['largest-contentful-paint'].numericValue,
      tbt: audit['total-blocking-time'].numericValue,
      cls: audit['cumulative-layout-shift'].numericValue,
      ttfb: audit['server-response-time'].numericValue,
    }

    results.push(row)
    fs.writeFileSync(path.join(outDir, `run-${run}.json`), JSON.stringify(report))

    if (args['save-assets'] && runnerResult.artifacts?.Trace) {
      fs.writeFileSync(
        path.join(outDir, `trace-run-${run}.json`),
        JSON.stringify(runnerResult.artifacts.Trace),
      )
    }

    console.log(
      `run ${run}`.padEnd(6),
      `perf ${String(row.performance).padStart(3)}`,
      `a11y ${String(row.accessibility).padStart(3)}`,
      `LCP ${seconds(row.lcp).padStart(7)}`,
      `TBT ${`${Math.round(row.tbt)} ms`.padStart(7)}`,
      `CLS ${row.cls.toFixed(3)}`,
      `TTFB ${`${Math.round(row.ttfb)} ms`}`,
    )
  }

  console.log(
    '\nmedian'.padEnd(6),
    `perf ${String(Math.round(median(results.map((row) => row.performance)))).padStart(3)}`,
    `a11y ${String(Math.round(median(results.map((row) => row.accessibility)))).padStart(3)}`,
    `LCP ${seconds(median(results.map((row) => row.lcp))).padStart(7)}`,
    `TBT ${`${Math.round(median(results.map((row) => row.tbt)))} ms`.padStart(7)}`,
    `CLS ${median(results.map((row) => row.cls)).toFixed(3)}`,
    `TTFB ${`${Math.round(median(results.map((row) => row.ttfb)))} ms`}`,
  )
  console.log(`Laporan JSON: ${outDir}`)
} finally {
  await chrome.kill()
}
