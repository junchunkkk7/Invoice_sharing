// Run through LibraryMySQLTests with a private Flask server and temporary uploads.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const base = 'http://127.0.0.1:' + process.argv[2]
const errors = []
const snap = async (page, name) => {
  if (process.env.SHARING_SCREENSHOTS) await page.screenshot({ path: process.env.SHARING_SCREENSHOTS + '/' + name + '.png' })
}
async function login(browser, username) {
  const page = await browser.newPage({ viewport: {width: 1440, height: 940}, locale: 'zh-CN' })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  const response = await page.request.post(base + '/api/auth/login', {
    data: { username, password: 'demo' },
  })
  assert.equal(response.status(), 200)
  await page.goto(base + '/index/projectShare')
  await page.locator('#projectShare.visible').waitFor()
  return page
}
async function test(browser) {
  const page = await login(browser, 'alice')
  const el = selector => page.locator(selector)
  const button = name => page.getByRole('button', { name, exact: true }).click()
  await el('.si-share-btn').click()
  await el('.si-picker input').first().check()
  assert.equal(await el('.si-picker label').count(), 2)
  assert(await el('.si-dialog[open] .si-primary').isDisabled())
  await page.fill('[aria-label=搜索接收人]', 'bob')
  await el('.si-results button').click()
  await snap(page, 'dialog')
  await button('确认共享')
  await el('.si-audience').waitFor()
  assert.match(await el('.si-audience').innerText(), /bob/)
  await el('.si-share-btn').click()
  await el('.si-picker input').check()
  await el('[name=audience][value=all]').check()
  await button('确认全员共享')
  await el('.shared-invoice-card').nth(1).waitFor()
  await el('.si-tabs button').first().click()
  await page.fill('[aria-label=搜索共享发票]', '销售方A')
  assert.equal(await el('.shared-invoice-card').count(), 1)
  await page.fill('[aria-label=搜索共享发票]', '')
  await el('.si-search select').selectOption('餐饮费')
  assert.equal(await el('.shared-invoice-card').count(), 1)
  await button('筛选')
  await page.fill('[aria-label=最低共享金额]', '300')
  await el('.si-empty').waitFor()
  await button('重置筛选')
  await el('.si-search button').click()
  await el('.shared-invoice-card').last().click()
  await page.waitForFunction(() => document.querySelector('.si-preview img')?.naturalWidth > 0)
  assert.equal(await el('#sharedInvoicePrompt').count(), 0)
  await snap(page, 'desktop')
  await el('.si-list-head input').check()
  const [zip] = await Promise.all([page.waitForEvent('download'), button('批量下载')])
  assert.equal(zip.suggestedFilename(), '共享发票.zip')
  assert.equal(fs.readFileSync(await zip.path()).subarray(0, 2).toString(), 'PK')
  await el('.si-list-head input').uncheck()
  for (const width of [360, 390, 760, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({width, height: 844})
    for (const selector of ['#projectShare', '.si-layout', '.si-detail', '.si-list']) {
      const metrics = await el(selector).evaluate(e => {
        const outer = e.getBoundingClientRect()
        const offenders = [...e.querySelectorAll('*')].filter(child => {
          const r = child.getBoundingClientRect()
          return r.width > 0 && (r.right > outer.right + 1 || r.left < outer.left - 1)
        }).slice(0, 5).map(child => ({
          tag: child.tagName,
          cls: child.className?.toString?.() || '',
          left: Math.round(child.getBoundingClientRect().left),
          right: Math.round(child.getBoundingClientRect().right),
        }))
        return { scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, outer: [Math.round(outer.left), Math.round(outer.right)], offenders }
      })
      assert(metrics.scrollWidth <= metrics.clientWidth + 1,
        `${selector} overflow at ${width}: ${JSON.stringify(metrics)}`)
    }
    if (width === 390 || width === 1024) await snap(page, 'width' + width)
  }

  const bob = await login(browser, 'bob')
  await bob.locator('.si-tabs button').last().click()
  await bob.locator('#projectShare .si-empty-art').waitFor()
  const approval = await page.request.post(base + '/__test__/approve')
  assert.equal(approval.status(), 204)
  await bob.locator('#sharedInvoiceRefresh').click()
  const use = bob.getByRole('button', { name: '使用 · 295.00 积分', exact: true })
  await use.waitFor()
  const balance = async () => (await (await bob.request.get(base + '/api/user/points')).json()).balance
  const before = await balance()
  const saved = bob.waitForResponse(response => response.url().endsWith('/save'))
  await use.click()
  assert.equal((await saved).status(), 201)
  await bob.locator('#projectShare .si-empty-art').waitFor()
  assert.equal(await balance(), before - 295)
  await bob.locator('[data-scope=all]').click()
  await bob.locator('.il-row').filter({hasText:'销售方A'}).waitFor()
  await el('#sharedInvoiceRefresh').click()
  await page.getByText('已被使用', { exact: true }).waitFor()
  await el('.shared-invoice-card').filter({ hasText: '全员可见' }).click()
  await button('取消共享')
  await button('确认取消共享')
  await el('.shared-invoice-card').filter({ hasText: '全员可见' }).waitFor({state:'hidden'})
  await bob.locator('#projectShareNav').click()
  await bob.locator('#projectShare .si-empty-art').waitFor()
  assert.equal(await bob.locator('.shared-invoice-card').count(), 0)
  await page.reload()
  await el('.shared-invoice-card').waitFor()
  assert.equal(await el('.shared-invoice-card').count(), 1)
  assert.deepEqual(errors, [])
}

async function main() {
  const browser = await chromium.launch({channel:'chrome', headless:true})
  try {
    await test(browser)
  } finally {
    await browser.close()
  }
}
main().catch(e => { console.error(errors, e); process.exitCode = 1 })
