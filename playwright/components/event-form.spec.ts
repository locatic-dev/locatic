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

test('how it works follows the draft tag and late policy', async ({ page }) => {
  const rules = page.getByRole('region', { name: 'how it works' })
  await expect(rules.getByRole('heading', { level: 3 })).toHaveText([
    'taking part',
    'tags',
    'late entries',
    'commits',
    'finding the event and its builders',
  ])
  await expect(rules.getByText('the event tag').first()).toBeVisible()
  await page.getByLabel('tag', { exact: true }).fill('BuildWeekend 26')
  await expect(
    rules.getByRole('link', { name: '#buildweekend-26' }).first(),
  ).toHaveAttribute('href', '/t/buildweekend-26')
  await expect(rules.getByText(/with a "late" badge/)).toBeVisible()
  await page.getByRole('switch', { name: /accept late submissions/ }).click()
  await expect(rules.getByText(/submissions close and no new/)).toBeVisible()
  await rules.screenshot({ path: test.info().outputPath('how-it-works.png') })
})
