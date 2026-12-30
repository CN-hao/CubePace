import { test, expect, type Page } from '@playwright/test'

async function openPractice(page: Page) {
  await page.addInitScript(() => {
    const attach = Element.prototype.attachShadow
    Element.prototype.attachShadow = function (options) {
      return attach.call(this, { ...options, mode: 'open' })
    }
  })
  await page.goto('/')
  await expect(page.getByTestId('scramble')).toHaveText(/^[ULFRBD]['2 ]/)
  await expect(page.getByRole('button', { name: 'Next scramble' })).toBeEnabled()
  await expect(page.getByRole('combobox', { name: 'Session' })).toBeEnabled()
}

test('keyboard flow saves, edits, deletes and restores a solve', async ({ page }) => {
  await openPractice(page)
  const guide = page.getByRole('button', { name: 'Dismiss timer guide' })
  await expect(guide).toBeVisible()
  const scramble = await page.getByTestId('scramble').boundingBox()
  const scores = await page.getByRole('region', { name: 'Recent solves' }).boundingBox()
  expect(scores && scramble && scores.x >= scramble.x + scramble.width).toBe(true)
  await page.keyboard.down('Space')
  await expect(page.locator('[data-timer]')).toHaveAttribute('data-tone', 'ready')
  await page.keyboard.up('Space')
  await expect(page.locator('[data-timer]')).toHaveAttribute('data-phase', 'running')
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: /^Edit solve/ })).toHaveCount(1)
  await expect(guide).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Next scramble' })).toBeEnabled()
  await expect(guide).toHaveCount(0)
  await page.getByRole('button', { name: /^Edit solve/ }).click()
  await page.getByRole('button', { name: '+2', exact: true }).click()
  await expect(page.getByRole('button', { name: /Edit solve .*\+$/ })).toBeVisible()
  await page.getByRole('button', { name: /^Edit solve/ }).click()
  await page.getByRole('button', { name: 'Delete solve' }).click()
  await expect(page.getByText('No solves yet')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /Edit solve .*\+$/ })).toBeVisible()
})

test('desktop pages share the same frame and practice keeps scores beside the timer', async ({ page }) => {
  await openPractice(page)
  const timer = page.locator('[data-timer]')
  const scores = page.getByRole('region', { name: 'Recent solves' })
  const preview = page.getByRole('img', { name: 'Scramble preview' })
  const frame = page.getByRole('main')
  const nav = page.getByRole('navigation')

  for (const viewport of [{ width: 801, height: 600 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }]) {
    await page.setViewportSize(viewport)
    const timerBox = await timer.boundingBox()
    const scoresBox = await scores.boundingBox()
    const previewBox = await preview.boundingBox()
    const practiceFrame = await frame.boundingBox()
    if (!timerBox || !scoresBox || !previewBox || !practiceFrame) throw new Error('Missing desktop practice layout')

    expect(Math.min(timerBox.x, previewBox.x)).toBeLessThan(viewport.width * .05)
    expect(scoresBox.x).toBeGreaterThan(timerBox.x + timerBox.width)
    expect(viewport.width - (scoresBox.x + scoresBox.width)).toBeLessThan(viewport.width * .05)
    if (viewport.width >= 1100) {
      expect(previewBox.x + previewBox.width).toBeLessThan(timerBox.x)
    } else {
      expect(previewBox.y).toBeGreaterThanOrEqual(timerBox.y + timerBox.height - 1)
    }
    expect(viewport.height - (previewBox.y + previewBox.height)).toBeLessThanOrEqual(60)
    expect(await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }))).toEqual(viewport)
    await nav.getByRole('button', { name: 'Solves' }).click()
    await expect(page.getByRole('heading', { name: 'Solves', level: 1 })).toBeVisible()
    expect(await frame.boundingBox()).toEqual(practiceFrame)
    expect(await page.getByRole('region', { name: 'Solves' }).boundingBox()).toMatchObject({
      x: practiceFrame.x,
      width: practiceFrame.width,
    })
    await nav.getByRole('button', { name: 'Practice' }).click()
  }
})

test('timer and scramble preview fit portrait, landscape and wide windows during inspection', async ({ page }) => {
  await openPractice(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: /Inspection/ }).check()
  await page.keyboard.press('Escape')
  const timer = page.locator('[data-timer]')
  await timer.focus()
  await page.keyboard.down('Space')
  await expect(timer).toHaveAttribute('data-tone', 'ready')
  await page.keyboard.up('Space')
  await expect(timer).toHaveAttribute('data-phase', 'inspection')

  const clock = page.getByTestId('clock')
  const preview = page.getByRole('img', { name: 'Scramble preview' })
  for (const viewport of [
    { width: 320, height: 568 }, { width: 430, height: 932 },
    { width: 667, height: 375 }, { width: 844, height: 390 },
    { width: 768, height: 1024 }, { width: 1366, height: 768 },
    { width: 3440, height: 1440 },
  ]) {
    await page.setViewportSize(viewport)
    await expect(clock).toBeInViewport({ ratio: 1 })
    await expect(preview).toBeInViewport({ ratio: 1 })
    await expect(timer.getByText('Hold, then release to start solving')).toBeInViewport({ ratio: 1 })
    const clockBox = await clock.boundingBox()
    const previewBox = await preview.boundingBox()
    if (!clockBox || !previewBox) throw new Error('Missing practice layout')
    expect(previewBox.x + previewBox.width <= clockBox.x || clockBox.y + clockBox.height <= previewBox.y).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
  }
})

test('dismisses the first-use guide across reloads', async ({ page }) => {
  await openPractice(page)
  const guide = page.getByRole('button', { name: 'Dismiss timer guide' })
  await guide.click()
  await page.keyboard.down('Space')
  await expect(page.locator('[data-timer]')).toHaveAttribute('data-tone', 'ready')
  await page.keyboard.press('Escape')
  await page.keyboard.up('Space')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Next scramble' })).toBeEnabled()
  await expect(guide).toHaveCount(0)
})

test('practice scores resize and scroll independently of the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPractice(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'history.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      format: 'cubepace', version: 1, sessions: [{ id: 'default', name: '', createdAt: 0 }],
      solves: Array.from({ length: 36 }, (_, index) => ({
        id: String(index), sessionId: 'default', createdAt: 36 - index,
        ms: 10000 + index * 100, penalty: 'none', scramble: 'R U',
      })),
    })),
  })

  const recent = page.getByRole('region', { name: 'Recent solves' })
  const list = recent.getByRole('list', { name: 'Recent solves' })
  await expect(list.getByRole('listitem')).toHaveCount(36)
  await expect(list).toHaveCSS('scrollbar-width', 'none')
  const tallHeight = await list.evaluate((element) => element.clientHeight)
  await page.setViewportSize({ width: 1440, height: 650 })
  const shortHeight = await list.evaluate((element) => element.clientHeight)
  expect(tallHeight - shortHeight).toBeGreaterThan(200)
  await list.hover()
  await page.mouse.wheel(0, 500)
  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await expect(recent.getByRole('heading')).toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)

  await list.focus()
  const scrollTop = await list.evaluate((element) => element.scrollTop)
  await page.keyboard.press('Space')
  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(scrollTop)
  await expect(page.locator('[data-timer]')).toHaveAttribute('data-phase', 'idle')
  const oldest = list.getByRole('button', { name: 'Edit solve 13.50' })
  await oldest.click()
  await expect(page.getByRole('dialog', { name: 'Edit solve' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 320, height: 640 })
  await expect(recent).toBeHidden()
  await page.getByRole('navigation').getByRole('button', { name: 'Solves' }).click()
  const history = page.getByRole('region', { name: 'Solves' })
  await expect(history.getByRole('listitem')).toHaveCount(36)
  await history.getByRole('button', { name: 'Edit solve 13.50' }).scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('shows and updates the inline scramble preview', async ({ page }) => {
  await openPractice(page)
  const preview = page.getByRole('img', { name: 'Scramble preview' })
  const svg = preview.locator('twisty-player svg').first()
  await expect(svg).toBeVisible()
  const previousDrawing = await svg.innerHTML()
  const scramble = page.getByTestId('scramble')
  const previousMoves = await scramble.innerText()
  await page.getByRole('button', { name: 'Next scramble' }).click()
  await expect(scramble).not.toHaveText(previousMoves)
  await expect.poll(() => svg.innerHTML()).not.toBe(previousDrawing)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('sessions, language and backup files work across reloads', async ({ page }) => {
  await openPractice(page)
  await page.getByRole('button', { name: 'New session' }).click()
  const sessionName = page.getByLabel('Session name')
  await expect(sessionName).toBeFocused()
  await sessionName.fill('Warmup')
  await page.getByRole('button', { name: 'Create session' }).click()
  await expect(page.getByRole('combobox', { name: 'Session' })).toHaveText('Warmup')
  await page.getByRole('button', { name: 'Settings' }).click()
  const language = page.getByRole('combobox', { name: 'Language' })
  await language.focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('option', { name: 'English' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(language).toBeFocused()
  await expect(language).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Space')
  await expect(page.getByRole('option', { name: 'English' })).toBeFocused()
  await page.keyboard.press('Home')
  await expect(page.getByRole('option', { name: '简体中文' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: '设置' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出备份' }).click()
  expect((await download).suggestedFilename()).toMatch(/^cubepace-.*\.json$/)
  const backup = {
    format: 'cubepace', version: 1, sessions: [{ id: 'imported', name: 'Imported', createdAt: 1 }],
    solves: [{ id: 'solve', sessionId: 'imported', ms: 15000, penalty: 'none', scramble: 'R U', createdAt: 1 }],
  }
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.getByText('备份已导入')).toBeVisible()
  const session = page.getByRole('combobox', { name: '训练分组' })
  await session.click()
  await page.getByRole('option', { name: 'Imported' }).click()
  await expect(page.getByRole('button', { name: '编辑成绩 15.00' })).toBeVisible()
  await page.reload()
  await expect(session).toHaveText('Imported')
  await expect(page.getByRole('button', { name: '编辑成绩 15.00' })).toBeVisible()
})

test.describe('touch practice', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('hold and release on a mobile viewport', async ({ page, context }) => {
    await openPractice(page)
    await expect(page.getByRole('img', { name: 'Scramble preview' }).locator('svg').first()).toBeVisible()
    const session = page.getByRole('combobox', { name: 'Session' })
    await session.tap()
    await page.getByRole('option', { name: 'Daily practice' }).tap()
    await expect(session).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Hold the timer until ready, release to start, then tap to stop.', { exact: true })).toBeVisible()
    const timer = page.locator('[data-timer]')
    const box = await timer.boundingBox()
    if (!box) throw new Error('Missing timer')
    const cdp = await context.newCDPSession(page)
    const point = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await expect(timer).toHaveAttribute('data-tone', 'ready')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(timer).toHaveAttribute('data-phase', 'running')
    await timer.tap()
    await expect(page.getByRole('region', { name: 'Recent solves' })).toBeHidden()
    await page.getByRole('navigation').getByRole('button', { name: 'Solves' }).tap()
    await expect(page.getByRole('button', { name: /^Edit solve/ })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Time' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe('personal best with motion set to ' + reducedMotion, () => {
    test.use({ reducedMotion, hasTouch: reducedMotion === 'no-preference' })

    test('celebrates a new result once without intercepting the timer', async ({ page, context }) => {
      await openPractice(page)
      const timer = page.locator('[data-timer]')
      await page.getByRole('button', { name: 'Settings' }).click()
      await page.locator('input[type=file]').setInputFiles({
        name: 'history.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          format: 'cubepace', version: 1, sessions: [{ id: 'default', name: '', createdAt: 0 }],
          solves: Array.from({ length: 12 }, (_, n) => ({
            id: String(n), sessionId: 'default', createdAt: 12 - n, scramble: 'R U',
            ms: n < 2 ? 60000 : 70000, penalty: 'none',
          })),
        })),
      })
      await expect(page.getByText('Backup imported')).toBeVisible()
      await expect(page.getByText('New personal best')).toHaveCount(0)
      await timer.focus()
      await page.keyboard.down('Space')
      await expect(timer).toHaveAttribute('data-tone', 'ready')
      await page.keyboard.up('Space')
      await page.keyboard.press('Space')
      const celebration = page.getByRole('status').filter({ hasText: 'New personal best' })
      await expect(celebration).toBeVisible()
      await expect(celebration.getByRole('listitem')).toHaveCount(3)
      const canvas = page.locator('canvas')
      if (reducedMotion === 'reduce') {
        await expect(canvas).toBeHidden()
      } else {
        await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => {
          const context = element.getContext('2d')
          return context?.getImageData(0, 0, element.width, element.height).data
            .some((value, index) => index % 4 === 3 && value > 0)
        })).toBe(true)
      }
      await expect(page.getByRole('button', { name: 'Next scramble' })).toBeEnabled()
      if (reducedMotion === 'no-preference') {
        const box = await timer.boundingBox()
        if (!box) throw new Error('Missing timer')
        const cdp = await context.newCDPSession(page)
        const point = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + 16) }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
        await expect(timer).toHaveAttribute('data-tone', 'ready')
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await page.keyboard.down('Space')
        await expect(timer).toHaveAttribute('data-tone', 'ready')
        await page.keyboard.up('Space')
      }
      await expect(celebration).toHaveCount(0)
      await expect(timer).toHaveAttribute('data-phase', 'running')
      await page.reload()
      await expect(page.getByRole('button', { name: 'Next scramble' })).toBeEnabled()
      await expect(celebration).toHaveCount(0)
    })
  })
}
