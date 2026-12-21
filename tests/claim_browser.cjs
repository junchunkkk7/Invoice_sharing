// Launched by test_invoice_library.py against its private Flask server and test database.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function test(page) {
  const el = selector => page.locator(selector)
  const wait = selector => el(selector).first().waitFor()
  const show = async selector => {
    await el(selector).waitFor({ state: 'visible' })
  }
  const hide = async selector => {
    await el(selector).waitFor({ state: 'hidden' })
  }
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(10000)

  await page.goto('http://127.0.0.1:' + process.argv[2])
  await page.fill('[name=username]', 'alice')
  await page.fill('[name=password]', 'demo')
  await page.locator('.login-submit').click()
  await el('.il-row').first().waitFor()

  await page.locator('a[href="/index/reimburse"]').first().click()
  await wait('.claim-card')
  assert.equal(await el('.claim-card').count(), 1)
  assert.equal(await el('.claim-card').getAttribute('data-claim-count'), '2')
  assert.match(await el('.claim-card .claim-cell-name').innerText(), /报销单 12月20日/)
  assert.match(await el('.claim-card .claim-cell-amount').innerText(), /587\.00/)

  // 进入详情：标题、分组、底部汇总
  await el('.claim-card .claim-cell-name').click()
  await show('#claimDetail')
  assert.equal(await el('#claimDetailTitle').innerText(), '报销单 12月20日')
  assert.equal(await el('.rb-d-row').count(), 2)
  assert.equal(await el('.rb-d-group').count(), 2)
  const summary = await el('.rb-detail-summary').innerText()
  assert.match(summary, /2张发票 总计¥587\.00/)
  assert.match(summary, /26年5月5日-26年5月5日/)
  assert.match(await el('.rb-d-group').first().innerText(), /餐饮费（1张\/295元）/)
  assert.match(await el('.rb-d-group').nth(1).innerText(), /交通费（1张\/292元）/)

  if (process.env.CLAIM_PREVIEW_PATH) {
    await page.setViewportSize({ width: 1536, height: 904 })
    await el('#reimburse').screenshot({ path: process.env.CLAIM_PREVIEW_PATH })
  }

  // 折叠分组与切换平铺
  await el('.rb-d-group-toggle').first().click()
  assert.equal(await el('.rb-d-row:visible').count(), 1)
  await el('.rb-d-group-toggle').first().click()
  assert.equal(await el('.rb-d-row:visible').count(), 2)
  await el('#claimGroupSwitch').click()
  assert.equal(await el('.rb-d-group').count(), 0)
  assert.equal(await el('.rb-d-row:visible').count(), 2)
  await el('#claimGroupSwitch').click()
  assert.equal(await el('.rb-d-group').count(), 2)

  // 排序菜单：倒序排序 / 正序排序
  const firstRowId = await el('.rb-d-row').first().getAttribute('data-invoice-id')
  await el('#claimSortBtn').click()
  await page.getByRole('menuitemradio', { name: '正序排序' }).click()
  assert.equal(await el('#claimSortBtn').innerText(), '正序排序')
  await el('#claimSortBtn').click()
  await page.getByRole('menuitemradio', { name: '倒序排序' }).click()
  assert.equal(await el('#claimSortBtn').innerText(), '倒序排序')
  assert.equal(await el('.rb-d-row').first().getAttribute('data-invoice-id'), firstRowId)

  // 重命名
  await el('#claimRenameBtn').click()
  await page.fill('#claimRenameInput', '十月出差')
  await page.keyboard.press('Enter')
  await el('#claimDetailTitle').filter({ hasText: '十月出差' }).waitFor()
  await wait('#toast.show')
  assert.match(await el('#toast').innerText(), /报销单名称已更新/)

  // 追加发票
  await el('#claimAppendBtn').click()
  await show('#claimAppendModal')
  assert.equal(await el('.rb-append-row').count(), 2)
  await page.fill('#claimAppendModal input[type=search]', '追加测试')
  assert.equal(await el('.rb-append-row').count(), 1)
  await el('.rb-append-row input[type=checkbox]').check()
  assert.match(await el('.rb-append-count').innerText(), /已选\s*1\s*张/)
  await el('#confirmAppendClaim').click()
  await hide('#claimAppendModal')
  await el('.rb-d-row').filter({ hasText: '追加测试销售方' }).waitFor()
  assert.equal(await el('.rb-d-row').count(), 3)
  assert.match(await el('.rb-detail-summary').innerText(), /3张发票 总计¥732\.50/)

  // 生成报销项目统计表与打印单
  const [stats] = await Promise.all([
    page.waitForEvent('download'),
    el('#claimGenerateStats').click(),
  ])
  assert.match(stats.suggestedFilename(), /十月出差_报销项目统计表_\d{8}_\d{4}\.xlsx$/)
  assert.equal(await stats.failure(), null)
  const [print] = await Promise.all([
    page.waitForEvent('download'),
    el('#claimGeneratePrint').click(),
  ])
  assert.match(print.suggestedFilename(), /十月出差_发票打印单_\d{8}_\d{4}\.pdf$/)
  assert.equal(await print.failure(), null)
  await wait('#toast.show')

  // 移出单张发票
  await el('.rb-d-row').filter({ hasText: '追加测试销售方' }).locator('.rb-remove-invoice').click()
  await el('.rb-d-row').filter({ hasText: '追加测试销售方' }).waitFor({ state: 'hidden' })
  assert.equal(await el('.rb-d-row').count(), 2)
  assert.match(await el('.rb-detail-summary').innerText(), /2张发票 总计¥587\.00/)

  // 移动端宽度不溢出
  for (const width of [360, 390, 760]) {
    await page.setViewportSize({ width, height: 844 })
    for (const selector of ['#reimburse', '.rb-detail']) {
      assert(await el(selector).evaluate(e => e.scrollWidth <= e.clientWidth), selector + ' overflow at ' + width)
    }
  }
  await page.setViewportSize({ width: 1536, height: 904 })

  // 删除报销单：取消一次，再确认删除
  await el('#deleteClaimBtn').click()
  await show('#claimDeleteModal')
  assert.match(await el('#claimDeleteModal').innerText(), /2 张发票会解除关联/)
  await el('#cancelDeleteClaim').click()
  await hide('#claimDeleteModal')
  assert.equal(await el('#claimDetail').count(), 1)
  await el('#deleteClaimBtn').click()
  await show('#claimDeleteModal')
  await el('#confirmDeleteClaim').click()
  await hide('#claimDetail')
  await show('#reimburseEmpty')
  assert.equal(await el('.claim-card').count(), 0)
  await wait('#toast.show')
  assert.match(await el('#toast').innerText(), /已删除报销单「十月出差」/)

  const unlinked = await (await page.request.get(new URL('/api/user/invoices?status=unlinked', page.url()).href)).json()
  assert.equal(unlinked.invoices.length, 4)
  const linked = await (await page.request.get(new URL('/api/user/invoices?status=linked', page.url()).href)).json()
  assert.equal(linked.invoices.length, 0)
  assert.deepEqual(errors, [])
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1536, height: 904 }, locale: 'zh-CN' })
    await test(page)
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})