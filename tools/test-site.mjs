// npm test [-- http://127.0.0.1:3001 --production]
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright'
const baseURL = process.argv[2] || 'http://127.0.0.1:3000'
const prod = process.argv.includes('--production')
const dir = 'test-results/' + (prod ? 'production' : 'local')
mkdirSync(dir, { recursive: true })
const errors = []
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
async function page(options = {}) {
  const p = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 }, ...options })
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 180))
  })
  p.on('request', (r) => {
    if (/\.(mp4|pdf)|\/private\//.test(r.url())) errors.push(r.url())
  })
  return p
}
const snap = (p, name) => p.screenshot({ path: dir + '/' + name + '.png' })
async function move(p, y) {
  await p.evaluate((y) => scrollTo(0, y), y)
  await p.waitForTimeout(180)
}
async function position(p) {
  return p.evaluate(() => {
    const track = document.querySelector('main>section')
    return {
      start: track.offsetTop,
      range: track.offsetHeight - track.firstElementChild.offsetHeight,
      scroll: scrollY,
    }
  })
}
async function widthCheck(p) {
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth === innerWidth),
    'Horizontal overflow at ' + p.url(),
  )
}
async function verifyMotion(p, label) {
  async function changed() {
    const a = await p.screenshot()
    await p.waitForTimeout(380)
    return !a.equals(await p.screenshot())
  }
  assert(await changed(), label + ' is static')
  await p.getByRole('button', { name: 'Pause ' + label }).click()
  await p.waitForTimeout(200)
  assert(!(await changed()), label + ' did not pause')
  await p.getByRole('button', { name: 'Resume ' + label }).click()
  assert(await changed(), label + ' did not resume')
}
async function sceneTest(width, height) {
  const p = await page({ viewport: { width, height }, hasTouch: width < 1000 })
  await p.goto('/')
  if (height > 550) await p.waitForSelector('[data-live]')
  else await p.waitForLoadState('networkidle')
  await widthCheck(p)
  await snap(p, 'hero-' + width)
  if (height <= 550) {
    assert.equal(await p.locator('[data-live]').count(), 0)
    await p.locator('main').getByRole('button', { name: 'Motion' }).tap()
    await p.getByText('films', { exact: true }).waitFor()
    await p.close()
    return
  }
  let { start, range } = await position(p)
  await move(p, (start - height) * 0.365)
  await snap(p, 'visor-' + width)
  if (width === 1440) {
    await verifyMotion(p, 'visor motion')
    await move(p, 0)
    await p.getByText('Scroll to explore').click()
    await p.waitForTimeout(300)
  } else await move(p, start - height * 1.24)
  await snap(p, 'network-' + width)
  if (width === 1440) await verifyMotion(p, 'sphere rotation')
  for (const [label, text] of [
    ['Web', 'websites'],
    ['Motion', 'films'],
    ['Identity', 'identities'],
  ]) {
    const b = p.locator('main').getByRole('button', { name: label })
    if (width < 1000) await b.tap()
    else {
      await b.focus()
      await p.keyboard.press('Enter')
    }
    await p.getByText(text, { exact: true }).waitFor()
    assert.equal(await b.getAttribute('aria-pressed'), 'true')
  }
  for (const [name, t] of [
    ['selected', 0.04],
    ['dissolve', 0.23],
    ['midpoint', 0.335],
    ['thought', 0.52],
    ['collect', 0.8],
    ['particles', 0.92],
    ['assembled', 1],
  ]) {
    await move(p, start + range * t)
    if (width === 1440 && name === 'selected') await verifyMotion(p, 'work strip and walk')
    await snap(p, name + '-' + width)
    await widthCheck(p)
  }
  await move(p, 100000)
  await snap(p, 'footer-' + width)
  if (width === 1440) {
    let reference
    for (let pass = 0; pass < 2; pass++) {
      for (let n = 10; n >= 0; n--) {
        await move(p, start + (range * n) / 10)
        if (n === 8) {
          const sample = await p.screenshot()
          if (reference) assert(reference.equals(sample), 'Particle reversal differs')
          reference = sample
        }
      }
      await move(p, start + range)
    }
    await move(p, start + range * 0.335)
    await p.reload()
    await p.waitForSelector('[data-live]')
    await p.waitForTimeout(300)
    const restored = await position(p)
    assert(
      Math.abs(restored.scroll - start - range * 0.335) < 3,
      'Reload lost the gallery ' + JSON.stringify(restored),
    )
    await p.setViewportSize({ width: 1360, height: 880 })
    await p.waitForTimeout(350)
    await widthCheck(p)
    const resized = await position(p)
    await move(p, resized.start + resized.range * 0.335)
    if (!prod) {
      await p.getByRole('link', { name: /Ember/ }).click()
      await p.waitForURL('**/work/ember')
      await p.goBack()
      await p.waitForSelector('[data-live]')
      await p.waitForTimeout(300)
      assert(
        Math.abs((await position(p)).scroll - resized.start - resized.range * 0.335) < 3,
        'Lost gallery on Back',
      )
    }
    await p.getByRole('link', { name: 'View work' }).click()
    await p.waitForURL('**/work')
  }
  await p.close()
}
async function fallback(mode) {
  const p = await page(mode === 'reduce' ? { reducedMotion: 'reduce' } : {})
  if (mode === 'blocked')
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return type === 'webgl2' ? null : get.call(this, type, ...rest)
      }
    })
  await p.goto('/', { waitUntil: 'networkidle' })
  if (mode === 'loss') {
    await p.waitForSelector('[data-live]')
    await p.evaluate(() =>
      document
        .querySelector('canvas')
        .getContext('webgl2')
        .getExtension('WEBGL_lose_context')
        .loseContext(),
    )
    await p.waitForTimeout(250)
  }
  assert.equal(await p.locator('[data-live]').count(), 0)
  await widthCheck(p)
  await snap(p, mode)
  await p.locator('main').getByRole('button', { name: 'Web' }).click()
  await p.getByText('websites', { exact: true }).waitFor()
  await p.getByRole('link', { name: 'View work' }).click()
  await p.waitForURL('**/work')
  await p.close()
}
async function paths() {
  const p = await page()
  await p.addInitScript(() => {
    let data = ''
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        async writeText(t) {
          data = t
        },
        async readText() {
          return data
        },
      },
    })
  })
  for (const url of [
    '/private/work/ember.png',
    '/private/reference/scroll.mp4',
    '/preview/scroll.mp4',
    '/preview/site.json',
    '/work/karan',
    '/work/coffee-guys',
    ...(prod ? ['/work/cluster', '/work/ember', '/preview/ember.png'] : []),
  ]) {
    const response = await p.request.get(url)
    assert.equal(response.status(), 404, url)
  }
  await p.goto('/', { waitUntil: 'networkidle' })
  await p.keyboard.press('Tab')
  assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Skip to content')
  await p.keyboard.press('Enter')
  await p.locator('header').getByText('Work').click()
  await p.waitForURL('**/work')
  if (!prod) {
    await p.getByRole('link', { name: /Cluster/ }).click()
    await p.waitForURL('**/work/cluster')
    await p.getByText('Next work').click()
    await p.waitForURL('**/work/ember')
    await p.getByText('All work').click()
    await p.waitForURL('**/work')
  }
  await p.locator('header').getByText('Studio').click()
  await p.waitForURL('**/studio')
  await p.locator('header').getByText('Contact').click()
  await p.waitForSelector('[data-live]')
  await p.waitForTimeout(500)
  assert(
    await p.evaluate(
      () => document.querySelector('#contact').getBoundingClientRect().top < innerHeight * 0.5,
    ),
    'Contact anchor moved',
  )
  const address = JSON.parse(readFileSync('src/content/site.json')).email
  assert.equal(await p.getByRole('link', { name: address }).getAttribute('href'), 'mailto:' + address)
  await p.getByRole('button', { name: 'Copy email address' }).click()
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), address)
  await p.locator('#contact').getByRole('button', { name: 'Web' }).click()
  await p.locator('#contact').getByRole('button', { name: 'Motion' }).click()
  const submissions = []
  await p.route('**/api/contact', async (route) => {
    submissions.push(route.request().postDataJSON())
    await route.fulfill({
      json: submissions.length === 1 ? { error: 'Please retry this inquiry.' } : { ok: true },
    })
  })
  const send = p.getByRole('button', { name: 'Send inquiry' })
  await send.click()
  assert.equal(submissions.length, 0)
  await p.getByLabel('Your email').fill('client@example.com')
  await p.getByLabel('Timeline').fill('October')
  await p.getByLabel('Budget').fill('Flexible')
  await p.locator('#idea').fill('An edit for a short film')
  await p.getByText('Copy brief').click()
  await p.getByText('Brief copied.').waitFor()
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /client@example.com.*October.*Flexible/s,
  )
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /An edit.*Web, Motion/s)
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await p.getByText('Copy brief').click()
  assert.match(await p.getByLabel('Copy manually').inputValue(), /An edit.*Web, Motion/s)
  await send.click()
  await p.getByText('Please retry this inquiry.').waitFor()
  assert.equal(await p.locator('#idea').inputValue(), 'An edit for a short film')
  assert.equal(await p.getByLabel('Your email').inputValue(), 'client@example.com')
  await send.click()
  await p.getByText('Thank you. Your inquiry was sent to Synapse.').waitFor()
  assert.equal(submissions.length, 2)
  const { id, ...payload } = submissions[1]
  assert.equal(id.length, 36)
  assert.deepEqual(payload, {
    email: 'client@example.com',
    idea: 'An edit for a short film',
    services: ['Web', 'Motion'],
    budget: 'Flexible',
    timeline: 'October',
    website: '',
  })
  assert(await p.getByRole('button', { name: 'Inquiry sent' }).isDisabled())
  assert.equal(
    (await p.request.post('/api/contact', { headers: { Origin: baseURL }, data: {} })).status(),
    400,
  )
  await p.getByText('Back to top').click()
  await p.waitForTimeout(300)
  assert.equal(await p.evaluate(() => scrollY), 0)
  await p.getByRole('link', { name: 'Start a project' }).click()
  await p.waitForURL('**/#contact')
  await p.close()
}
async function profile() {
  const p = await page({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const session = await p.context().newCDPSession(p)
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 80,
    downloadThroughput: 1250000,
    uploadThroughput: 500000,
  })
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await p.addInitScript(() => {
    window.metrics = { lcp: 0, cls: 0 }
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.metrics.lcp = e.startTime
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.metrics.cls += e.value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await p.goto('/')
  await p.waitForSelector('[data-live]', { timeout: 30000 })
  await p.waitForTimeout(1200)
  console.log('Mobile lab', await p.evaluate(() => window.metrics))
  await p.close()
}
function privacy() {
  const source = JSON.parse(readFileSync('src/content/site.json'))
  const excluded = source.projects
    .filter((p) => !p.approved)
    .flatMap((p) =>
      [p.summary, p.source, p.detail, p.slug === 'ember' ? 'work/ember' : p.title].filter(Boolean),
    )
  for (const dir of ['.next/server', '.next/static', 'public'])
    for (const file of readdirSync(dir, { recursive: true })) {
      assert(!/scroll\.mp4|Synapse-Guide\.pdf|private[\\/]work/i.test(file), 'Unexpected media ' + file)
      if (!/\.(html|rsc|js|map|json|txt|css|body)$/.test(file)) continue
      const content = readFileSync(dir + '/' + file, 'utf8')
      for (const phrase of [...excluded, 'scroll.mp4', 'Synapse-Guide.pdf', 'private/work'])
        assert(!content.includes(phrase), file + ' contains ' + phrase)
    }
}
try {
  if (prod) {
    privacy()
    await profile()
  }
  await paths()
  console.log('Navigation, preview restrictions, brief and clipboard passed')
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [768, 1024],
    [844, 390],
  ]) {
    await sceneTest(width, height)
    console.log('Passed', width, height)
  }
  for (const mode of ['reduce', 'blocked', 'loss']) {
    await fallback(mode)
    console.log('Passed', mode)
  }
  assert.deepEqual(errors, [])
  console.log('No page or console errors')
} finally {
  await browser.close()
}
