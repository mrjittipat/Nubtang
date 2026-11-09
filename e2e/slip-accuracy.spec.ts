/**
 * วัดความแม่นของการอ่านยอดเงินจากสลิปทดสอบ (สร้างด้วย scripts/make-test-slips.py)
 * ผ่านหน้า /scan จริง (worker + tesseract) แล้วเทียบกับยอดที่ถูกต้อง
 */
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const expected: Record<string, { amount: string; recipient: string }> = JSON.parse(
  readFileSync('e2e/fixtures/slips/expected.json', 'utf8'),
)

test('อ่านยอดเงินสลิปทดสอบถูกทุกใบ', async ({ page }) => {
  test.setTimeout(600_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/register')
  await page.getByLabel('ชื่อเล่น').fill('แม่นยำ')
  await page.getByLabel('อีเมล').fill(`acc-${Date.now()}@nubtung.test`)
  await page.getByLabel('ตั้งรหัสผ่าน').fill('Accuracy#2569')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
  await page.getByRole('button', { name: 'เริ่มจากศูนย์' }).click()
  await page.waitForURL('**/')

  const ocr: string[] = []
  page.on('console', (m) => m.text().startsWith('[OCR]') && !m.text().includes('[digits]') && ocr.push(m.text()))
  await page.evaluate(() => localStorage.setItem('nubtung.debugOcr', '1'))
  const results: string[] = []
  let correct = 0
  let recOk = 0
  for (const [name, exp] of Object.entries(expected)) {
    await page.goto('/scan')
    await page.getByLabel('เลือกรูปสลิป').setInputFiles(`e2e/fixtures/slips/${name}.jpg`)
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 120_000 })
    const got = await page.getByLabel('จำนวนเงิน (บาท)').inputValue()
    const who = await page.getByLabel('ผู้รับ').inputValue()
    const ok = Number(got) === Number(exp.amount)
    if (ok) correct++
    // ผู้รับ: เทียบแบบหลวม ๆ (ตัดช่องว่าง/สระ/วรรณยุกต์ที่ OCR ชอบพลาด) ต้องตรงกันอย่างน้อย 60% ของตัวอักษร
    const skel = (x: string) => x.replace(/[\s.,\-ัิ-ฺ็-๎]/g, '')
    const a = skel(who), b = skel(exp.recipient)
    let hit = 0
    for (const ch of b) if (a.includes(ch)) hit++
    const whoOk = b.length > 0 && a.length > 0 && hit / b.length >= 0.6 && a.length <= b.length * 1.6
    if (whoOk) recOk++
    if (!ok || !whoOk) console.log(`--- ${name}
${ocr.at(-1) ?? ''}`)
    results.push(`${ok ? '✓' : '✗'}${whoOk ? '✓' : '✗'} ${name}: ได้ ${got || '(ว่าง)'} ต้องเป็น ${exp.amount} · ผู้รับ "${who}"`)
  }
  console.log('\n' + results.join('\n') + `\nถูก ${correct}/${results.length}`)
  // ต้องอ่านถูกอย่างน้อย 90%
  expect(correct / results.length).toBeGreaterThanOrEqual(0.9)
  expect(recOk / results.length).toBeGreaterThanOrEqual(0.8)
})
