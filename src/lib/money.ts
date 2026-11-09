/** เงินทั้งหมดเก็บเป็นสตางค์ (จำนวนเต็ม) */

const nfInt = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 })

/** แปลงข้อความบาท เช่น "1,234.5" → 123450 สตางค์ ไม่ผ่าน float; คืน null ถ้าไม่ใช่ตัวเลข */
export function parseBaht(input: string | number): number | null {
  const s = String(input).replace(/[,\s฿]/g, '').trim()
  const m = /^(-)?(\d*)(?:\.(\d*))?$/.exec(s)
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) return null
  const whole = m[2] === '' ? 0 : Number(m[2])
  const frac = Number(((m[3] ?? '') + '00').slice(0, 2))
  const v = whole * 100 + frac
  return m[1] ? -v : v
}

/** บาท → สตางค์ (ใช้กับค่าคงที่ในโค้ด) */
export const baht = (b: number) => Math.round(b * 100)

/** สตางค์ → ข้อความบาท ไม่มี ฿ เช่น 123450 → "1,234.50" */
export function satangToBahtString(satang: number, decimals: 'always' | 'auto' = 'always'): string {
  const abs = Math.abs(satang)
  const whole = Math.trunc(abs / 100)
  const frac = abs % 100
  const sign = satang < 0 ? '-' : ''
  const w = nfInt.format(whole)
  if (decimals === 'auto' && frac === 0) return sign + w
  return sign + w + '.' + String(frac).padStart(2, '0')
}

/** ฿1,234.50 (ติดลบเป็น −฿50) */
export function fmt(satang: number, decimals: 'always' | 'auto' = 'auto'): string {
  return (satang < 0 ? '−' : '') + '฿' + satangToBahtString(Math.abs(satang), decimals)
}

/** มีเครื่องหมายเสมอ +฿350 / −฿50 */
export function fmtSigned(satang: number, positive: boolean, decimals: 'always' | 'auto' = 'auto'): string {
  return (positive ? '+' : '−') + '฿' + satangToBahtString(Math.abs(satang), decimals)
}

/** ปัดขึ้นเป็นบาทเต็ม */
export function ceilToBaht(satang: number): number {
  return Math.ceil(satang / 100) * 100
}
