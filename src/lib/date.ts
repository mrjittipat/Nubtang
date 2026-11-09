const dShort = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
const dNoYear = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' })
const mShort = new Intl.DateTimeFormat('th-TH', { month: 'short', year: 'numeric' })
const mOnly = new Intl.DateTimeFormat('th-TH', { month: 'short' })

export const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

/** 9 พ.ย. 2569 */
export const thaiDate = (d: Date | number) => dShort.format(d)
/** 9 พ.ย. */
export const thaiDayMonth = (d: Date | number) => dNoYear.format(d)
/** พ.ย. 2569 */
export const thaiMonthYear = (d: Date | number) => mShort.format(d)
/** พ.ย. */
export const thaiMonth = (d: Date | number) => mOnly.format(d)

/** พ.ย. 2569 จาก YYYY-MM */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${THAI_MONTHS_SHORT[m - 1]} ${y + 543}`
}

/** พ.ย. 69 จาก YYYY-MM */
export function monthLabelShort(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${THAI_MONTHS_SHORT[m - 1]} ${String(y + 543).slice(-2)}`
}

export const pad2 = (n: number) => String(n).padStart(2, '0')

/** 12:10 */
export function hhmm(d: Date | number): string {
  const x = new Date(d)
  return `${pad2(x.getHours())}:${pad2(x.getMinutes())}`
}

/** YYYY-MM ตามเวลาท้องถิ่น */
export function monthKey(d: Date | number): string {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}`
}

/** YYYY-MM-DD ตามเวลาท้องถิ่น */
export function dayKey(d: Date | number): string {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const idx = y * 12 + (m - 1) + n
  return `${Math.floor(idx / 12)}-${pad2((idx % 12) + 1)}`
}

/** [ต้นเดือน, ต้นเดือนถัดไป) เป็น ms ของ YYYY-MM */
export function monthRange(month: string): [number, number] {
  const [y, m] = month.split('-').map(Number)
  return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()]
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export function startOfDay(d: Date | number): number {
  const x = new Date(d)
  return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
}

/** วันในเดือน โดยปัดวันที่เกินให้เป็นวันสุดท้ายของเดือน */
export function dateInMonth(month: string, day: number, hour = 9): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, Math.min(day, daysInMonth(month)), hour).getTime()
}

/** วันนี้ / เมื่อวาน / 7 พ.ย. */
export function relativeDayLabel(d: number, now = Date.now()): string {
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86400000)
  if (diff === 0) return 'วันนี้'
  if (diff === 1) return 'เมื่อวาน'
  return thaiDayMonth(d)
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 5) return 'ดึกแล้วนะ'
  if (h < 12) return 'สวัสดีตอนเช้า'
  if (h < 17) return 'สวัสดีตอนบ่าย'
  if (h < 20) return 'สวัสดีตอนเย็น'
  return 'สวัสดีตอนค่ำ'
}

/** ค่าสำหรับ <input type="datetime-local"> */
export function toLocalInput(d: number): string {
  const x = new Date(d)
  return `${dayKey(x)}T${hhmm(x)}`
}
