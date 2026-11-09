import { describe, expect, it } from 'vitest'
import { hasSlipKeyword, parseSlipText } from './slipParser'
import { guessCategory } from './guessCategory'

// ข้อความตัวอย่างแต่งขึ้นเอง ไม่ใช่สลิปจริง
const A = `โอนเงินสำเร็จ
9 พ.ย. 69 12:10 น.
จาก
นาย ก. (บัญชีของฉัน)
ถึง
ร้านข้าวมันไก่ป้าแดง
พร้อมเพย์ xxx-xxx-1234
จำนวนเงิน
50.00 บาท`

const B = `รายการสำเร็จ
01 พ.ย. 2569 - 08:45
จาก น.ส. ข. xxx-x-x1234-x
ไปยัง หอพักสุขใจ xxx-x-x5678-x
ธนาคารไทยพาณิชย์
จำนวน: 3,500.00 บาท
ค่าธรรมเนียม 0.00 บาท`

// OCR มักแทรกช่องว่างระหว่างอักษรไทย
const C = `โ อ น เ งิ น ส ำ เ ร็ จ
3 ต.ค. 69 19:05
ผู้รับ ร้ า น ส ะ ด ว ก ซื้ อ
ค่าธรรมเนียม 0.00 บาท
จ ำ น ว น เ งิ น 89.00 บาท`

const D = `Transfer successful
05 Nov 2026 21:30
To: Game Topup Online
Amount 150.00 THB`

const E = `รับเงินสำเร็จ
1 พ.ย. 69 10:00 น.
จาก แม่
ถึง นาย ก.
กสิกรไทย
จำนวนเงิน 2,000.00 บาท`

describe('parseSlipText', () => {
  it('สลิปพร้อมเพย์ ปี พ.ศ. 2 หลัก', () => {
    const r = parseSlipText(A)
    expect(r.amount).toBe(5000)
    expect(r.recipient).toBe('ร้านข้าวมันไก่ป้าแดง')
    expect(r.channel).toBe('พร้อมเพย์')
    expect(r.looksLikeSlip).toBe(true)
    expect(new Date(r.date!)).toEqual(new Date(2026, 10, 9, 12, 10))
    expect(guessCategory(r.recipient, r.kind)).toBe('อาหาร')
  })
  it('จำนวนมีคอมมา ไม่เอาค่าธรรมเนียม ตัดเลขบัญชีออกจากชื่อผู้รับ', () => {
    const r = parseSlipText(B)
    expect(r.amount).toBe(350000)
    expect(r.recipient).toBe('หอพักสุขใจ')
    expect(r.channel).toBe('ไทยพาณิชย์')
    expect(new Date(r.date!)).toEqual(new Date(2026, 10, 1, 8, 45))
  })
  it('ข้อความ OCR มีช่องว่างแทรก', () => {
    const r = parseSlipText(C)
    expect(r.amount).toBe(8900)
    expect(r.recipient).toBe('ร้านสะดวกซื้อ')
    expect(r.looksLikeSlip).toBe(true)
    expect(new Date(r.date!).getMonth()).toBe(9)
  })
  it('สลิปภาษาอังกฤษ', () => {
    const r = parseSlipText(D)
    expect(r.amount).toBe(15000)
    expect(r.recipient).toBe('Game Topup Online')
    expect(new Date(r.date!)).toEqual(new Date(2026, 10, 5, 21, 30))
  })
  it('สลิปรับเงินเป็นรายรับ', () => {
    const r = parseSlipText(E)
    expect(r.kind).toBe('income')
    expect(r.amount).toBe(200000)
    expect(r.channel).toBe('กสิกรไทย')
  })
  it('รูปทั่วไปไม่ใช่สลิป', () => {
    const r = parseSlipText('ภาพวิวทะเล\nเที่ยวกันเถอะ 2026')
    expect(r.looksLikeSlip).toBe(false)
    expect(r.amount).toBeNull()
    expect(hasSlipKeyword('ภาพวิวทะเล')).toBe(false)
    expect(hasSlipKeyword(C)).toBe(true)
  })
  it('ข้อความจาก OCR จริง (สระอำแยก, สระหลงในชื่อเดือน)', () => {
    // ข้อความจริงที่ tesseract อ่านจากรูปทดสอบ e2e/fixtures/slip-demo.jpg
    const r = parseSlipText(
      'โอนเงินสําเร็จ\n\n9 พ.ุย. 69 12:10 wu.\n\nจาก\n\nนาย ก. (บัญชีของฉัน)\nถึง\n\nร้านข้าวมันไก่ป่าแดง\nพร้อมเพย์ >๐-๐๐-1234\n\nจํานวนเงิน\n\n50.00 บาท\n\nค่าธรรมเนียม 0.00 บาท\n',
    )
    expect(r.looksLikeSlip).toBe(true)
    expect(r.amount).toBe(5000)
    expect(r.recipient).toBe('ร้านข้าวมันไก่ป่าแดง')
    expect(new Date(r.date!)).toEqual(new Date(2026, 10, 9, 12, 10))
  })
  it('เลขไทย', () => {
    expect(parseSlipText('จำนวนเงิน ๑๒๐.๕๐ บาท').amount).toBe(12050)
  })
})
