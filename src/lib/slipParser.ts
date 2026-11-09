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

// ---------- ประเภทบรรทัด ----------
const AMOUNT_LABEL = /จำนวนเงิน|จำนวน|ยอดเงินที่โอน|ยอดโอน|ยอดชำระ|ยอดเงิน(?!คงเหลือ)|amount|total/i
const FEE_LABEL = /ค่าธรรมเนียม|ธรรมเนียม|fee/i
const BAD_LABEL = /คงเหลือ|balance|เลขที่|รหัส|อ้างอิง|ref|transaction\s*id|เลขบัญชี|account|เบอร์|โทร|เวลา|วันที่/i
/** บรรทัดเลขบัญชี/พร้อมเพย์ที่ปิดบางหลัก เช่น xxx-x-x1234-x */
const MASKED = /(?:[xX*%•]{2,}[-\s]?[xX*%•\d-]*\d{2,})|(?:\d{3}-\d-[xX*]{2,})|(?:พร้อมเพย์|promptpay)\s*[\dxX*%()\-\s๐-๙]{6,}/
/** บรรทัดเลขบัญชีที่ปิดบางหลัก รวมแบบที่ OCR อ่านเพี้ยน เช่น 20(-%-%1234-% */
export function isMasked(l: string): boolean {
  if (MASKED.test(l)) return true
  const t = l.replace(/\s/g, '')
  if (t.length < 8 || t.length > 24) return false
  const allowed = t.replace(/[^\dxX*%•()¢\-]/g, '').length
  const digits = t.replace(/\D/g, '').length
  const marks = t.replace(/[^xX*%•\-]/g, '').length
  return allowed / t.length >= 0.85 && digits >= 3 && (marks >= 3 || (t.includes('-') && digits >= 4))
}

/** ยอดเงินที่น่าจะเป็นไปได้: 1,234.56 / 1234.56 / 1234 */
const MONEY = /(?<![\d.,:/-])(\d{1,3}(?:,\d{3})+|\d{1,7})(?:[.,](\d{2}))?(?![\d:/])/g
/** คำว่า บาท ที่ OCR ชอบอ่านเพี้ยน */
const BAHT_AFTER = /^\s*(?:[นuบ]?\s*บ\s*า\s*[ทหn]|บ\.|thb|฿)/i

type LineKind = 'amount' | 'fee' | 'bad' | 'none'
function lineLabel(l: string): LineKind {
  if (FEE_LABEL.test(l)) return 'fee'
  if (BAD_LABEL.test(l)) return 'bad'
  if (AMOUNT_LABEL.test(l)) return 'amount'
  return 'none'
}

/** บรรทัดขยะจาก OCR (เช่นลาย QR): ไม่มีตัวเลขเงินและตัวอักษรสั้นกระจัดกระจาย */
function isNoise(l: string): boolean {
  if (/\d/.test(l)) return false
  const words = l.split(/\s+/).filter(Boolean)
  return words.length === 0 || words.every((w) => w.length <= 4)
}

interface Candidate {
  value: number
  score: number
  line: number
}

/** เลือกยอดเงินด้วยการให้คะแนนตัวเลขทุกตัวในสลิป */
export function pickAmount(lines: string[]): number | null {
  return pickAmountDetailed(lines).value
}

/**
 * เหมือน pickAmount แต่คืนบรรทัดที่ใช้ด้วย และบรรทัดที่ "น่าจะเป็นยอดเงิน" แม้อ่านตัวเลขไม่ได้
 * (ใช้ไปอ่านซ้ำแบบตัวเลขอย่างเดียว)
 */
export function pickAmountDetailed(lines: string[]): { value: number | null; line: number; labelLine: number } {
  let labelLine = -1
  for (let i = 0; i < lines.length; i++) if (lineLabel(lines[i]) === 'amount' && labelLine < 0) labelLine = i
  const cands: Candidate[] = []
  // ป้ายกำกับล่าสุดที่เห็น (ใช้กับบรรทัดตัวเลขที่ไม่มีป้ายของตัวเอง เช่นสลิปที่ป้ายอยู่บรรทัดบน)
  let ctx: LineKind = 'none'
  let ctxDist = 99
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    const own = lineLabel(l)
    if (isMasked(l) || (/\d{1,2}[:.]\d{2}\s*(?:น|$)/.test(l) && /[ก-ฮ]\.[ก-ฮ]|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i.test(l))) {
      // บรรทัดเลขบัญชีหรือวันเวลา: ไม่ใช่ยอดเงิน
      if (own !== 'none') {
        ctx = own
        ctxDist = 0
      }
      continue
    }
    const effective: LineKind = own !== 'none' ? own : ctxDist <= 6 ? ctx : 'none'
    if (effective === 'fee' || effective === 'bad') {
      if (own !== 'none') {
        ctx = own
        ctxDist = 0
      } else if (/\d/.test(l)) {
        // ใช้ป้ายนี้ไปแล้วหนึ่งบรรทัดตัวเลข ไม่ลากไปบรรทัดถัดไป
        ctx = 'none'
      }
      continue
    }
    MONEY.lastIndex = 0
    for (let m = MONEY.exec(l); m; m = MONEY.exec(l)) {
      const whole = m[1].replace(/,/g, '')
      // ตัวเลขยาวไม่มีคอมมา (เลขอ้างอิง/บัญชี) ไม่ใช่ยอดเงิน
      if (!m[2] && !m[1].includes(',') && whole.length > 6) continue
      const value = parseBaht(whole + (m[2] ? '.' + m[2] : ''))
      if (value == null || value <= 0) continue
      const after = l.slice(m.index + m[0].length)
      let score = 0
      if (m[2]) score += 3
      if (m[1].includes(',')) score += 1
      if (BAHT_AFTER.test(after)) score += 3
      if (own === 'amount') score += 5
      else if (effective === 'amount') score += Math.max(1, 5 - ctxDist)
      // ตัวเลขเป็นเนื้อหาหลักของบรรทัด
      if (l.trim().startsWith(m[0].trim().slice(0, 1)) && l.replace(/[^\d]/g, '').length === whole.length + (m[2]?.length ?? 0)) score += 1
      // มีตัวอักษรอังกฤษติดอยู่ เช่น EDC123 = รหัส ไม่ใช่เงิน
      if (/[a-z]$/i.test(l.slice(0, m.index))) score -= 4
      if (score >= 3) cands.push({ value, score, line: i })
    }
    if (own !== 'none') {
      ctx = own
      ctxDist = 0
    } else if (!isNoise(l)) ctxDist += 1
    else ctxDist += 0.25
    // เจอยอดที่ชัดเจน (มีทศนิยมหรือคำว่าบาท) แล้ว ไม่ลากป้าย จำนวน ไปบรรทัดอื่น
    if (effective === 'amount' && cands.some((c) => c.line === i && c.score >= 6)) ctx = 'none'
  }
  if (!cands.length) return { value: null, line: -1, labelLine }
  cands.sort((a, b) => b.score - a.score || a.line - b.line)
  return { value: cands[0].value, line: cands[0].line, labelLine }
}

const LABELED_TO = /^(?:ไปยัง|ไปที่|ถึง|ผู้รับ(?:เงิน)?|โอนให้|to)\s*:?\s*(.*)$/i
const NOT_NAME = /สำเร็จ|successful|จำนวน|ค่าธรรมเนียม|บาท|thb|รหัส|เลขที่|อ้างอิง|ธนาคาร|bank|สแกน|ตรวจสอบ|คงเหลือ|^(?:จาก|from)\b/i

function looksLikeName(l: string): boolean {
  const letters = l.replace(/[^A-Za-z\u0E01-\u0E4E]/g, '').length
  if (letters < 3) return false
  if (NOT_NAME.test(l) || isMasked(l)) return false
  if (/\d{1,2}\s*[ก-ฮ]\.[ก-ฮ]\.?\s*\d{2,4}/.test(l)) return false
  return letters / l.replace(/\s/g, '').length >= 0.5
}

const cleanName = (s: string) =>
  s
    .replace(/^[^A-Za-z\u0E01-\u0E4E]+/, '')
    .replace(/\s*(?:x{2,}|\*{2,}|[0-9-]{6,}).*$/i, '')
    .trim()

/** ต่อชื่อที่ขึ้นบรรทัดใหม่: ภาษาไทยต่อกันเลย ภาษาอังกฤษเว้นวรรค */
function joinName(parts: string[]): string {
  return parts.reduce((acc, p) => {
    if (!acc) return p
    return /[\u0E00-\u0E7F-]$/.test(acc) && /^[\u0E00-\u0E7F]/.test(p) ? acc + p : acc + ' ' + p
  }, '')
}

export function pickRecipient(lines: string[]): string {
  // 1) มีป้าย ไปยัง/ถึง/ผู้รับ
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(LABELED_TO)
    if (m) {
      const same = cleanName(m[1])
      if (same && looksLikeName(same)) return same
      const parts: string[] = []
      for (let j = i + 1; j < lines.length && parts.length < 2; j++) {
        if (isMasked(lines[j]) || !looksLikeName(lines[j])) {
          if (parts.length) break
          continue
        }
        parts.push(cleanName(lines[j]))
      }
      if (parts.length) return joinName(parts)
    }
  }
  // 2) ไม่มีป้าย (เช่น make by KBank หรือรูปถ่ายที่ป้ายจางหาย): ชื่อที่อยู่ก่อนเลขบัญชีปิดหลักใบที่สอง
  const masked = lines.map((l, i) => (isMasked(l) ? i : -1)).filter((i) => i >= 0)
  if (masked.length >= 2) {
    const parts: string[] = []
    for (let j = masked[1] - 1; j > masked[0] && parts.length < 2; j--) {
      if (looksLikeName(lines[j])) parts.unshift(cleanName(lines[j]))
      else if (parts.length) break
    }
    if (parts.length) return joinName(parts)
  }
  // 3) เลขบัญชีจางหายไปด้วย (รูปถ่าย): กลุ่มบรรทัดชื่อกลุ่มสุดท้ายก่อนยอดเงิน (กลุ่มแรกคือผู้โอน)
  const det = pickAmountDetailed(lines)
  const stops = [det.line, det.labelLine].filter((i) => i >= 0)
  const end = stops.length ? Math.min(...stops) : lines.length
  const start = masked.length === 1 ? masked[0] + 1 : 0
  const groups: string[][] = []
  let cur: string[] = []
  for (let i = start; i < end; i++) {
    if (looksLikeName(lines[i])) cur.push(cleanName(lines[i]))
    else if (cur.length) {
      groups.push(cur)
      cur = []
    }
  }
  if (cur.length) groups.push(cur)
  if (groups.length >= 2 || (masked.length === 1 && groups.length >= 1)) return joinName(groups[groups.length - 1].slice(0, 2))
  // ชื่อผู้โอนกับผู้รับติดกันเป็นกลุ่มเดียว: บรรทัดแรกคือผู้โอน ที่เหลือคือผู้รับ
  if (groups.length === 1 && groups[0].length >= 2 && masked.length === 0) return joinName(groups[0].slice(1, 3))
  return ''
}

export function parseSlipText(raw: string): SlipData {
  const text = normalizeOcr(raw)
  const lines = text.split('\n')
  const compact = text.replace(/\s+/g, '').toLowerCase()
  const looksLikeSlip = SLIP_KEYWORDS.some((k) => compact.includes(k))

  const amount = pickAmount(lines)
  const recipient = pickRecipient(lines)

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
