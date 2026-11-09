/**
 * ทดสอบสแกนสลิปทีละใบด้วยรูปสลิปที่แต่งขึ้นเอง (e2e/fixtures/slip-demo.jpg)
 */
import { test, expect } from '@playwright/test'

test('สแกนสลิป 1 ใบ อ่านยอดและผู้รับ แล้วกันบันทึกซ้ำ', async ({ page }) => {
  page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/register')
  await page.getByLabel('ชื่อเล่น').fill('สแกน')
  await page.getByLabel('อีเมล').fill(`scan-${Date.now()}@nubtung.test`)
  await page.getByLabel('ตั้งรหัสผ่าน').fill('Scan#2569x')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
  await page.getByRole('button', { name: 'ใส่ข้อมูลตัวอย่าง' }).click()
  await page.waitForURL('**/')

  await page.goto('/scan')
  await page.getByLabel('เลือกรูปสลิป').setInputFiles('e2e/fixtures/slip-demo.jpg')
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByLabel('จำนวนเงิน (บาท)')).toHaveValue('50')
  await expect(page.getByLabel('ผู้รับ')).toHaveValue(/ข้าวมันไก่/)
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('อ่านสลิปได้แล้ว')
  await page.screenshot({ path: 'screenshots/390-scan-result.png' })
  await page.getByRole('button', { name: 'บันทึกรายการ' }).click()
  await page.waitForURL('**/')
  await expect(page.getByText(/ร้านข้าวมันไก่/).first()).toBeVisible()
  await expect(page.getByText('บันทึกรายการจากสลิปแล้ว')).toBeVisible()

  // สแกนซ้ำต้องเตือน
  await page.goto('/scan')
  await page.getByLabel('เลือกรูปสลิป').setInputFiles('e2e/fixtures/slip-demo.jpg')
  await expect(page.getByText('สลิปนี้บันทึกไปแล้ว')).toBeVisible({ timeout: 120_000 })
})

test('สแกนหลายใบ คัดสลิปออกจากภาพทั่วไป แล้วบันทึกทีเดียว', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/register')
  await page.getByLabel('ชื่อเล่น').fill('หลายใบ')
  await page.getByLabel('อีเมล').fill(`multi-${Date.now()}@nubtung.test`)
  await page.getByLabel('ตั้งรหัสผ่าน').fill('Multi#2569x')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
  await page.getByRole('button', { name: 'ใส่ข้อมูลตัวอย่าง' }).click()
  await page.waitForURL('**/')

  await page.goto('/scan/multi')
  await page.getByLabel('เลือกรูปหลายรูปจากคลังภาพ').setInputFiles(['e2e/fixtures/slip-demo.jpg', 'e2e/fixtures/photo.jpg'])
  await expect(page.getByText('สแกนครบ 2 รูป')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByRole('tab', { name: /สลิป 1/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /ภาพทั่วไป 1/ })).toBeVisible()
  await expect(page.getByText('เลือกแล้ว 1 ใบ')).toBeVisible()
  await page.screenshot({ path: 'screenshots/390-scan-multi-result.png', fullPage: true })
  await page.getByRole('button', { name: 'บันทึก 1 รายการ' }).click()
  await expect(page.getByText('บันทึกแล้ว', { exact: true })).toBeVisible()
})
