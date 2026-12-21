import { expect, test } from './fixtures'

test.use({ locale: 'en-GB', timezoneId: 'Asia/Kolkata' })

test.beforeEach(async ({ page }) => {
  await page.goto('/event-form')
  test.info().annotations.push({
    type: 'boundary',
    description: 'Real event form, memory submit; no provider/backend',
  })
})

for (const width of [390, 1280]) {
  test(`event form fields stay compact and in bounds at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    const kind = page.getByLabel('kind', { exact: true })
    const where = page.getByLabel('where', { exact: true })
    await expect(kind).toHaveValue('hackathon')
    // Sized to their text instead of filling half the form.
    for (const select of [kind, where]) {
      expect((await select.boundingBox())!.width).toBeLessThan(200)
    }

    for (const label of ['starts', 'ends', 'submissions close']) {
      const input = page.getByLabel(label, { exact: true })
      const picker = page.getByRole('button', {
        name: `pick ${label} date and time`,
      })
      const inputBox = (await input.boundingBox())!
      const pickerBox = (await picker.boundingBox())!
      // The calendar button sits outside the field, to its right.
      expect(pickerBox.x).toBeGreaterThanOrEqual(inputBox.x + inputBox.width)
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: test.info().outputPath(`event-form-${width}.png`),
      fullPage: true,
    })
  })
}

test('date fields mark AM and PM on a 24-hour clock', async ({ page }) => {
  const meridiems = page.getByTestId('meridiem')
  // Defaults: starts 10:00, ends 06:00, submissions close 10:00.
  await expect(meridiems).toHaveText(['AM', 'AM', 'AM'])
  await page.getByLabel('ends', { exact: true }).fill('2026-12-28T18:30')
  await expect(meridiems).toHaveText(['AM', 'PM', 'AM'])
})

test('links accept any https site and default their label to its host', async ({
  page,
}) => {
  await expect(page.getByText('links', { exact: true })).toBeVisible()
  const url = page.getByLabel('link 1 url')
  await expect(url).toHaveAttribute('placeholder', 'https://')
  await url.fill('https://www.devfolio.co/my-hack')
  await expect(page.getByLabel('link 1 label')).toHaveAttribute(
    'placeholder',
    'devfolio.co',
  )
  await page.getByRole('button', { name: '+ add link' }).click()
  await page.getByLabel('link 2 url').fill('discord.gg/builders')
  await page.getByLabel('link 2 label').fill('chat')
  await page.getByLabel('name', { exact: true }).fill('Build Weekend')
  await page.getByLabel('tag', { exact: true }).fill('buildweekend-26')
  await page.getByRole('button', { name: 'create event' }).click()
  const submitted = JSON.parse(
    (await page.getByLabel('submitted values').textContent())!,
  )
  expect(submitted.links).toEqual([
    { url: 'https://www.devfolio.co/my-hack', title: null },
    { url: 'discord.gg/builders', title: 'chat' },
  ])
})

test('field help sits next to its field and follows the draft', async ({
  page,
}) => {
  // Empty draft tag: plain words, never a placeholder chip.
  await page.getByRole('button', { name: 'how tag works' }).click()
  const tagHelp = page.getByRole('dialog')
  await expect(tagHelp).toContainText('submitting adds the tag to the project')
  await page.keyboard.press('Escape')
  await expect(tagHelp).toBeHidden()

  await page.getByLabel('tag', { exact: true }).fill('BuildWeekend 26')
  await page.getByRole('button', { name: 'how tag works' }).click()
  await expect(
    page.getByRole('dialog').getByRole('link', { name: '#buildweekend-26' }),
  ).toHaveAttribute('href', '/t/buildweekend-26')
  await page.screenshot({ path: test.info().outputPath('tag-help.png') })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  await page
    .getByRole('button', { name: 'how submissions close works' })
    .click()
  await expect(page.getByRole('dialog')).toContainText(
    'each submission records the latest commit at submit time',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  const lateHelp = page.getByRole('button', {
    name: 'how late submissions works',
  })
  await lateHelp.click()
  await expect(page.getByRole('dialog')).toContainText('late badge')
  await page.keyboard.press('Escape')
  await page.getByRole('switch', { name: 'accept late submissions' }).click()
  await lateHelp.click()
  await expect(page.getByRole('dialog')).toContainText(
    'submissions close at the deadline',
  )
  await page.keyboard.press('Escape')

  // Below the form: what the organizer can expect, not how to take part.
  const rules = page.getByRole('region', { name: 'how it works' })
  await expect(rules.getByRole('heading', { level: 3 })).toHaveText([
    'after you create it',
    'getting found',
  ])
  await expect(rules).toContainText('share its link to bring builders in')
  await expect(rules).not.toContainText('withdraw your submissions')
  await rules.screenshot({ path: test.info().outputPath('how-it-works.png') })
})

test('field help opens on hover and pins on click', async ({ page }) => {
  await page.getByLabel('tag', { exact: true }).fill('BuildWeekend 26')
  const trigger = page.getByRole('button', { name: 'how tag works' })
  const tip = page.getByRole('dialog')

  // Hover reads the tip without taking focus from the form.
  await trigger.hover()
  await expect(tip).toContainText('submitting adds')
  await expect(page.getByLabel('tag', { exact: true })).toBeFocused()

  // The pointer can travel into the tip to reach its link.
  await tip.getByRole('link', { name: '#buildweekend-26' }).hover()
  await expect(tip).toBeVisible()

  await page.mouse.move(0, 0)
  await expect(tip).toBeHidden()

  // A click while hover-opened pins it: leaving no longer closes it.
  await trigger.hover()
  await expect(tip).toBeVisible()
  await trigger.click()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(400)
  await expect(tip).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tip).toBeHidden()
})

test('a help button does not shift its field out of line', async ({ page }) => {
  const tops = await Promise.all(
    ['starts', 'ends', 'submissions close'].map(async (label) =>
      Math.round(
        (await page.getByLabel(label, { exact: true }).boundingBox())!.y,
      ),
    ),
  )
  expect(new Set(tops).size).toBe(1)
})
