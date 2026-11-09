import { guessCategory, looksLikeIncome } from './guessCategory'
import { parseBaht } from './money'
import { startOfDay } from './date'

export interface QuickEntry {
  name: string
  /** สตางค์ */
  amount: number
  kind: 'income' | 'expense'
  /** epoch ms */
  date: number
  /** ชื่อหมวดที่เดา */
  category: string
}

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙'
const toArabic = (s: string) => s.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)))

/**
 * แยกข้อความภาษาธรรมชาติ เช่น "ข้าวมันไก่ 50", "เงินเดือน 18500", "กาแฟ 45 บาท เมื่อวาน"
 * คืน null ถ้าไม่เจอจำนวนเงิน
 */
export function parseQuickEntry(input: string, now = Date.now()): QuickEntry | null {
  let text = toArabic(input).replace(/\s+/g, ' ').trim()
  if (!text) return null

  // วันที่
  const today = startOfDay(now)
  const nowTime = now - today
  let dayOffset = 0
  const dayWords: [RegExp, (m: RegExpMatchArray) => number][] = [
    [/เมื่อวานซืน/, () => 2],
    [/เมื่อวาน/, () => 1],
    [/(\d{1,2})\s*วัน(?:ที่แล้ว|ก่อน)/, (m) => Number(m[1])],
    [/วันนี้/, () => 0],
  ]
  for (const [re, f] of dayWords) {
    const m = text.match(re)
    if (m) {
      dayOffset = f(m)
      text = text.replace(re, ' ')
      break
    }
  }
  // วันที่แบบ 5/11 (วัน/เดือน)
  let explicitDate: number | null = null
  const dm = text.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s|$)/)
  if (dm) {
    const d = new Date(now)
    let y = d.getFullYear()
    if (dm[3]) {
      y = Number(dm[3])
      if (y < 100) y += 2500
      if (y > 2400) y -= 543
    }
    explicitDate = new Date(y, Number(dm[2]) - 1, Number(dm[1])).getTime() + 12 * 3600000
    text = text.replace(dm[0], ' ')
  }

  // เครื่องหมายบอกรายรับ/รายจ่าย
  let sign: 'income' | 'expense' | null = null
  const signM = text.match(/(?:^|\s)([+-])\s*(?=\d)/)
  if (signM) {
    sign = signM[1] === '+' ? 'income' : 'expense'
    text = text.replace(signM[0], ' ')
  }

  // จำนวนเงิน: ตัวเลขตัวสุดท้าย (รองรับ 1,234.50 / 1.5k / 2พัน)
  const numRe = /(\d[\d,]*(?:\.\d+)?)\s*(k|K|พัน|หมื่น)?\s*(?:บาท|บ\.|฿)?/g
  let last: RegExpExecArray | null = null
  for (let m = numRe.exec(text); m; m = numRe.exec(text)) last = m
  if (!last) return null
  let amount = parseBaht(last[1])
  if (amount == null || amount <= 0) return null
  const mult = last[2] === 'หมื่น' ? 10000 : last[2] ? 1000 : 1
  amount *= mult
  text = (text.slice(0, last.index) + ' ' + text.slice(last.index + last[0].length)).replace(/฿|บาท/g, ' ')

  const name = text.replace(/\s+/g, ' ').trim()
  const kind = sign ?? (looksLikeIncome(name) ? 'income' : 'expense')
  const category = guessCategory(name, kind)

  const date = explicitDate ?? today - dayOffset * 86400000 + (dayOffset === 0 ? nowTime : 12 * 3600000)
  return { name: name || category, amount, kind, date, category }
}
