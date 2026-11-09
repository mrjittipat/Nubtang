/** ดึงข้อมูลจากข้อความ OCR ของสลิปโอนเงิน */
import { parseBaht } from './money'

export interface SlipData {
  /** สตางค์ */
  amount: number | null
  recipient: string
  /** epoch ms */
  date: number | null
  channel: string
  kind: 'income' | 'expense'
  /** ข้อความดูเหมือนสลิป */
  looksLikeSlip: boolean
}

const TH_MONTHS: Record<string, number> = {
  'ม.ค.': 0, 'มค': 0, 'มกราคม': 0, 'ก.พ.': 1, 'กพ': 1, 'กุมภาพันธ์': 1, 'มี.ค.': 2, 'มีค': 2, 'มีนาคม': 2,
  'เม.ย.': 3, 'เมย': 3, 'เมษายน': 3, 'พ.ค.': 4, 'พค': 4, 'พฤษภาคม': 4, 'มิ.ย.': 5, 'มิย': 5, 'มิถุนายน': 5,
  'ก.ค.': 6, 'กค': 6, 'กรกฎาคม': 6, 'ส.ค.': 7, 'สค': 7, 'สิงหาคม': 7, 'ก.ย.': 8, 'กย': 8, 'กันยายน': 8,
  'ต.ค.': 9, 'ตค': 9, 'ตุลาคม': 9, 'พ.ย.': 10, 'พย': 10, 'พฤศจิกายน': 10, 'ธ.ค.': 11, 'ธค': 11, 'ธันวาคม': 11,
}
const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export const SLIP_KEYWORDS = ['โอนเงินสำเร็จ', 'รายการสำเร็จ', 'จำนวนเงิน', 'ชำระเงินสำเร็จ', 'เติมเงินสำเร็จ', 'ทำรายการสำเร็จ', 'transfersuccessful', 'successful']

const BANKS: [RegExp, string][] = [
  [/พร้อมเพย์|promptpay/i, 'พร้อมเพย์'],
  [/กสิกร|kbank|k\+/i, 'กสิกรไทย'],
  [/ไทยพาณิชย์|scb/i, 'ไทยพาณิชย์'],
  [/กรุงเทพ|bbl|bualuang/i, 'กรุงเทพ'],
  [/กรุงไทย|ktb|krungthai/i, 'กรุงไทย'],
  [/กรุงศรี|krungsri|bay/i, 'กรุงศรี'],
  [/ทหารไทย|ttb/i, 'ทีทีบี'],
  [/ออมสิน|gsb|mymo/i, 'ออมสิน'],
  [/truemoney|ทรูมันนี่/i, 'TrueMoney'],
]

/** OCR ภาษาไทยมักมีช่องว่างแทรกระหว่างตัวอักษร: ยุบช่องว่างระหว่างอักษรไทย */
export function normalizeOcr(text: string): string {
  return text
    .replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)))
    .replace(/\r/g, '')
    // OCR มักได้ นิคหิต+สระอา แทน สระอำ
    .replace(/ํา/g, 'ำ')
    // สระ/วรรณยุกต์หลงมาหลังจุด เช่น "พ.ุย." → "พ.ย."
    .replace(/\.[ัิ-ฺ็-๎]+/g, '.')
    .split('\n')
    .map((l) => l.replace(/([฀-๿])[ \t]+(?=[฀-๿])/g, '$1').replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

const NUM = /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/

function amountFrom(s: string): number | null {
  const m = s.match(new RegExp(NUM.source + '\\s*(?:บาท|thb|฿)?', 'i'))
  if (!m) return null
  return parseBaht(m[1] + (m[2] ? '.' + m[2] : ''))
}

export function parseSlipText(raw: string): SlipData {
  const text = normalizeOcr(raw)
  const lines = text.split('\n')
  const compact = text.replace(/\s+/g, '').toLowerCase()
  const looksLikeSlip = SLIP_KEYWORDS.some((k) => compact.includes(k))

  // จำนวนเงิน: บรรทัดที่มีคำว่า "จำนวนเงิน"/"จำนวน"/"amount" (บรรทัดเดียวกันหรือบรรทัดถัดไป)
  let amount: number | null = null
  for (let i = 0; i < lines.length && amount == null; i++) {
    if (/จำนวนเงิน|จำนวน|amount/i.test(lines[i]) && !/ค่าธรรมเนียม|fee/i.test(lines[i])) {
      const rest = lines[i].replace(/.*(?:จำนวนเงิน|จำนวน|amount)\s*:?/i, '')
      amount = amountFrom(rest) ?? (lines[i + 1] ? amountFrom(lines[i + 1]) : null)
    }
  }
  // สำรอง: ตัวเลขที่ตามด้วย "บาท" ซึ่งไม่ใช่ค่าธรรมเนียม
  if (amount == null) {
    for (const l of lines) {
      if (/ค่าธรรมเนียม|fee/i.test(l)) continue
      const m = l.match(new RegExp(NUM.source + '\\s*(?:บาท|thb)', 'i'))
      if (m) {
        amount = parseBaht(m[1] + (m[2] ? '.' + m[2] : ''))
        break
      }
    }
  }

  // ผู้รับ
  let recipient = ''
  for (let i = 0; i < lines.length && !recipient; i++) {
    const m = lines[i].match(/^(?:ไปยัง|ไปที่|ถึง|ผู้รับ(?:เงิน)?|to)\s*:?\s*(.*)$/i)
    if (m) {
      recipient = m[1].trim() || (lines[i + 1] ?? '').trim()
    }
  }
  recipient = recipient.replace(/\s*(?:x{2,}|\*{2,}|[0-9-]{6,}).*$/i, '').trim()

  // วันเวลา
  let date: number | null = null
  const enRe = /(\d{1,2})\s*([a-z]{3})[a-z]*\s*(\d{2,4})/i
  let d: number | null = null
  let mo: number | null = null
  let y: number | null = null
  const monthIdx = (tok: string) => {
    const k = tok.replace(/[.\s]/g, '')
    for (const [name, idx] of Object.entries(TH_MONTHS)) if (name.replace(/\./g, '') === k) return idx
    return null
  }
  for (const m of text.matchAll(/(\d{1,2})\s*([ก-๎.]{2,12})\s*(\d{2,4})/g)) {
    const idx = monthIdx(m[2])
    if (idx != null) {
      d = Number(m[1])
      mo = idx
      y = Number(m[3])
      break
    }
  }
  if (mo == null) {
    const em = text.match(enRe)
    if (em && EN_MONTHS.includes(em[2].toLowerCase())) {
      d = Number(em[1])
      mo = EN_MONTHS.indexOf(em[2].toLowerCase())
      y = Number(em[3])
    }
  }
  if (d != null && mo != null && y != null) {
    // ปีสองหลัก: 69 → พ.ศ. 2569; ปีสี่หลักที่เกิน 2400 คือ พ.ศ.
    if (y < 100) y = y >= 40 ? 2500 + y - 543 : 2000 + y
    else if (y > 2400) y -= 543
    const t = text.match(/(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*(?:น\.?|น)?/)
    const hh = t ? Number(t[1]) : 12
    const mm = t ? Number(t[2]) : 0
    const dt = new Date(y, mo, d, hh < 24 ? hh : 12, mm < 60 ? mm : 0)
    if (!isNaN(dt.getTime()) && dt.getDate() === d) date = dt.getTime()
  }

  const channel = BANKS.find(([re]) => re.test(text))?.[1] ?? (looksLikeSlip ? 'โอนเงิน' : '')
  const kind = /รับเงิน|เงินเข้า|ได้รับเงิน|receive/i.test(compact) ? 'income' : 'expense'
  return { amount, recipient, date, channel, kind, looksLikeSlip }
}

/** คัดแยกแบบเร็ว: มีคำบ่งชี้ว่าเป็นสลิปไหม */
export function hasSlipKeyword(raw: string): boolean {
  const c = normalizeOcr(raw).replace(/\s+/g, '').toLowerCase()
  return ['โอนเงินสำเร็จ', 'จำนวนเงิน', 'รายการสำเร็จ'].some((k) => c.includes(k)) || SLIP_KEYWORDS.some((k) => c.includes(k))
}
