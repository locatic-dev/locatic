import { expect, expectSettled, test } from './fixtures/test'

// Public tag pages and the events directory. Signed-out visitors can browse
// every project tagged with a topic and the list of build events; unknown
// events are a real 404.

function pathname(url: string) {
  return new URL(url).pathname.replace(/(.)\/$/, '$1')
}

test.describe('public tag page', () => {
  test('renders the tag as its heading', async ({ page }) => {
    const response = await page.goto('/t/typescript')
    expect(response?.status()).toBe(200)
    await expectSettled(
      page,
      page.getByRole('heading', { level: 1, name: '#typescript' }),
    )
  })

  test('redirects an unnormalized tag to its canonical URL', async ({
    page,
  }) => {
    await page.goto('/t/TypeScript')
    await expect.poll(() => pathname(page.url())).toBe('/t/typescript')
    await expect(
      page.getByRole('heading', { level: 1, name: '#typescript' }),
    ).toBeVisible()
  })
})

test.describe('public events', () => {
  test('the events directory renders', async ({ page }) => {
    const response = await page.goto('/events')
    expect(response?.status()).toBe(200)
    await expectSettled(
      page,
      page.getByRole('heading', { level: 1, name: 'events' }),
    )
  })

  test('an unknown event is a 404', async ({ page }) => {
    const response = await page.goto('/e/no-such-event-anywhere')
    expect(response?.status()).toBe(404)
    await expect(page.getByText('event not found')).toBeVisible()
  })
})
