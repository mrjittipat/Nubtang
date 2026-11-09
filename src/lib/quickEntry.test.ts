import { describe, expect, it } from 'vitest'
import { parseQuickEntry } from './quickEntry'
import { guessCategory } from './guessCategory'
import { dayKey } from './date'

const NOW = new Date(2026, 10, 9, 19, 20).getTime()
const p = (s: string) => parseQuickEntry(s, NOW)

describe('parseQuickEntry', () => {
  it('ข้าวมันไก่ 50', () => {
    expect(p('ข้าวมันไก่ 50')).toMatchObject({ name: 'ข้าวมันไก่', amount: 5000, kind: 'expense', category: 'อาหาร', date: NOW })
  })
  it('เงินเดือน 18500 เป็นรายรับ', () => {
    expect(p('เงินเดือน 18500')).toMatchObject({ name: 'เงินเดือน', amount: 1850000, kind: 'income', category: 'เงินเดือน' })
  })
  it('กาแฟ 45 บาท เมื่อวาน', () => {
    const r = p('กาแฟ 45 บาท เมื่อวาน')!
    expect(r).toMatchObject({ name: 'กาแฟ', amount: 4500, kind: 'expense', category: 'อาหาร' })
    expect(dayKey(r.date)).toBe('2026-11-08')
  })
  it('ทศนิยมและคอมมา', () => {
    expect(p('ค่าไฟ 1,234.50')).toMatchObject({ amount: 123450, category: 'บิล/ค่าน้ำไฟ' })
  })
  it('สัญลักษณ์ ฿ นำหน้า', () => {
    expect(p('เติมน้ำมัน ฿200')).toMatchObject({ name: 'เติมน้ำมัน', amount: 20000, category: 'เดินทาง' })
  })
  it('เครื่องหมาย + บังคับเป็นรายรับ', () => {
    expect(p('ยืมเพื่อนคืน +300')).toMatchObject({ kind: 'income', amount: 30000 })
  })
  it('ขายของออนไลน์ เป็นรายได้เสริม', () => {
    expect(p('ขายของออนไลน์ 350')).toMatchObject({ kind: 'income', category: 'รายได้เสริม' })
  })
  it('หน่วย k และ พัน', () => {
    expect(p('โบนัส 1.5k')).toMatchObject({ amount: 150000, kind: 'income' })
    expect(p('ค่าหอ 3พัน')).toMatchObject({ amount: 300000, category: 'บิล/ค่าน้ำไฟ' })
  })
  it('เลขไทย และ 3 วันก่อน', () => {
    const r = p('ดูหนัง ๒๒๐ 3 วันก่อน')!
    expect(r).toMatchObject({ amount: 22000, category: 'บันเทิง' })
    expect(dayKey(r.date)).toBe('2026-11-06')
  })
  it('วันที่แบบ 5/11', () => {
    const r = p('ซื้อยา 5/11 120')!
    expect(r).toMatchObject({ amount: 12000, category: 'สุขภาพ', name: 'ซื้อยา' })
    expect(dayKey(r.date)).toBe('2026-11-05')
  })
  it('ไม่มีชื่อ ใช้ชื่อหมวดแทน', () => {
    expect(p('99')).toMatchObject({ name: 'อื่นๆ', amount: 9900, kind: 'expense' })
  })
  it('ไม่มีตัวเลข คืน null', () => {
    expect(p('ข้าวมันไก่')).toBeNull()
    expect(p('')).toBeNull()
  })
})

describe('guessCategory', () => {
  it('เลือกคีย์เวิร์ดที่ยาวที่สุด', () => {
    expect(guessCategory('ชานมไข่มุก', 'expense')).toBe('อาหาร')
    expect(guessCategory('ซื้อหนังสือ', 'expense')).toBe('การเรียน')
    expect(guessCategory('ค่าเน็ตมือถือ', 'expense')).toBe('บิล/ค่าน้ำไฟ')
    expect(guessCategory('ร้านข้าวมันไก่ป้าแดง', 'expense')).toBe('อาหาร')
    expect(guessCategory('เติมเกมออนไลน์', 'expense')).toBe('บันเทิง')
    expect(guessCategory('รับโอนจาก แม่', 'income')).toBe('อั่งเปา/ของขวัญ')
    expect(guessCategory('อะไรก็ไม่รู้', 'expense')).toBe('อื่นๆ')
  })
})
