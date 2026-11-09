import { describe, expect, it } from 'vitest'
import { baht, ceilToBaht, fmt, fmtSigned, parseBaht, satangToBahtString } from './money'
import { monthLabel, monthLabelShort, thaiDate, addMonths } from './date'

describe('สตางค์ ↔ บาท', () => {
  it('parseBaht แปลงข้อความเป็นสตางค์โดยไม่ใช้ float', () => {
    expect(parseBaht('50')).toBe(5000)
    expect(parseBaht('1,234.5')).toBe(123450)
    expect(parseBaht('0.1')).toBe(10)
    expect(parseBaht('0.29')).toBe(29)
    expect(parseBaht('฿18,500.00')).toBe(1850000)
    expect(parseBaht('.5')).toBe(50)
    expect(parseBaht('12.999')).toBe(1299)
  })
  it('parseBaht คืน null เมื่อไม่ใช่ตัวเลข', () => {
    expect(parseBaht('')).toBeNull()
    expect(parseBaht('abc')).toBeNull()
    expect(parseBaht('.')).toBeNull()
  })
  it('baht() แปลงค่าคงที่เป็นสตางค์', () => {
    expect(baht(9260)).toBe(926000)
    expect(baht(0.3)).toBe(30)
  })
  it('จัดรูปแบบเงินภาษาไทย', () => {
    expect(satangToBahtString(123450)).toBe('1,234.50')
    expect(fmt(123450, 'always')).toBe('฿1,234.50')
    expect(fmt(1850000)).toBe('฿18,500')
    expect(fmt(5025)).toBe('฿50.25')
    expect(fmt(-5000)).toBe('−฿50')
    expect(fmtSigned(35000, true)).toBe('+฿350')
    expect(fmtSigned(5000, false)).toBe('−฿50')
  })
  it('ปัดขึ้นเป็นบาท', () => {
    expect(ceilToBaht(120001)).toBe(120100)
    expect(ceilToBaht(120000)).toBe(120000)
  })
})

describe('วันที่ไทย', () => {
  it('แสดงปี พ.ศ.', () => {
    expect(thaiDate(new Date(2026, 10, 9))).toBe('9 พ.ย. 2569')
    expect(monthLabel('2026-11')).toBe('พ.ย. 2569')
    expect(monthLabelShort('2027-09')).toBe('ก.ย. 70')
  })
  it('บวกเดือนข้ามปี', () => {
    expect(addMonths('2026-11', 2)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
  })
})
