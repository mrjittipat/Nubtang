/**
 * ถ่าย screenshot ทุกหน้าที่ความกว้าง 360 / 390 / 430 / 1280 px เก็บใน screenshots/
 * พร้อมตรวจว่าไม่มีหน้าไหนเลื่อนแนวนอนได้
 * รัน: npm run screens
 */
import { test, expect, type Page } from '@playwright/test'

const WIDTHS = [360, 390, 430, 1280]
const PUBLIC = ['/welcome', '/login', '/register']
const PRIVATE = ['/', '/add', '/summary', '/budget', '/wallets', '/installments', '/scan', '/scan/multi']

async function noHorizontalScroll(page: Page, path: string, width: number) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(over, `${path} @${width}px เลื่อนแนวนอนได้ ${over}px`).toBeLessThanOrEqual(0)
}

const shotName = (path: string, width: number) =>
  `screenshots/${width}-${path === '/' ? 'home' : path.slice(1).replace(/\//g, '-')}.png`

test('screenshot ทุกหน้า', async ({ browser }) => {
  // สมัครบัญชีเดโมครั้งเดียว แล้วใช้ storage เดิมกับทุกขนาดจอ
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' })
  const page = await ctx.newPage()
  for (const path of PUBLIC) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width >= 1000 ? 800 : 844 })
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(300)
      await noHorizontalScroll(page, path, width)
      await page.screenshot({ path: shotName(path, width), fullPage: true })
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/register')
  await page.getByLabel('ชื่อเล่น').fill('น้องทดสอบ')
  await page.getByLabel('อีเมล').fill(`screens-${Date.now()}@nubtung.test`)
  await page.getByLabel('ตั้งรหัสผ่าน').fill('Screens#2569')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
  await page.getByRole('button', { name: 'ใส่ข้อมูลตัวอย่าง' }).click()
  await page.waitForURL('**/')
  await page.waitForTimeout(800)

  for (const path of PRIVATE) {
    for (const width of WIDTHS) {
      const height = path === '/add' && width < 1000 ? 667 : width >= 1000 ? 800 : 844
      await page.setViewportSize({ width, height })
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(500)
      await noHorizontalScroll(page, path, width)
      if (path === '/add') {
        // หน้าเพิ่มรายการต้องพอดีจอโดยไม่ต้องเลื่อนแนวตั้ง
        const overY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
        expect(overY, `/add @${width}x${height} ต้องไม่ต้องเลื่อน`).toBeLessThanOrEqual(0)
      }
      await page.screenshot({ path: shotName(path, width), fullPage: path !== '/add' })
    }
  }
  await ctx.close()
})
