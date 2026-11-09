/** คำนวณการผ่อนแบบ pure */
import { addMonths, dateInMonth } from '../lib/date'
import { ceilToBaht } from '../lib/money'
import type { Installment, Transaction } from './types'

/** คำนวณยอดผ่อน ดอกเบี้ยคงที่ (flat rate) ต่อเดือน ยอดต่องวดปัดขึ้นเป็นบาท */
export function quoteInstallment(price: number, months: number, monthlyRatePct: number) {
  // ดอกเบี้ยรวม = ราคา × อัตรา% × จำนวนเดือน  (คิดเป็นสตางค์ ปัดขึ้น)
  const interestRaw = Math.ceil((price * Math.round(monthlyRatePct * 100) * months) / 10000)
  const perMonth = ceilToBaht(Math.ceil((price + interestRaw) / months))
  const total = perMonth * months
  return { perMonth, total, interest: total - price }
}

/** วันตัดของงวดที่ n (เริ่ม 1) */
export function periodDate(inst: Installment, n: number): number {
  return dateInMonth(addMonths(inst.startMonth, n - 1), inst.chargeDay, 8)
}

/** จำนวนงวดที่ถึงวันตัดแล้ว ณ เวลา now */
export function periodsDue(inst: Installment, now: number): number {
  let n = 0
  for (let i = 1; i <= inst.months; i++) if (periodDate(inst, i) <= now) n = i
  return n
}

/** งวดถัดไป (ms) หรือ null ถ้าผ่อนครบแล้ว */
export function nextPeriod(inst: Installment, now: number): number | null {
  const n = periodsDue(inst, now)
  return n >= inst.months ? null : periodDate(inst, n + 1)
}

/** รายการรายจ่ายงวดผ่อนที่ถึงวันตัดแล้วแต่ยังไม่มีในระบบ (ไม่สร้างซ้ำ) */
export function pendingInstallmentCharges(
  inst: Installment,
  existing: Transaction[],
  now: number,
  categoryId?: number,
): Transaction[] {
  const have = new Set(existing.filter((t) => t.installmentId === inst.id).map((t) => t.installmentNo))
  const out: Transaction[] = []
  const due = periodsDue(inst, now)
  for (let n = 1; n <= due; n++) {
    if (have.has(n)) continue
    out.push({
      userId: inst.userId,
      kind: 'expense',
      amount: inst.perMonth,
      walletId: inst.walletId,
      categoryId,
      note: `ผ่อน${inst.name} งวด ${n}/${inst.months}`,
      date: periodDate(inst, n),
      source: 'manual',
      installmentId: inst.id,
      installmentNo: n,
    })
  }
  return out
}

/** ยอดที่ยังต้องผ่อน */
export function remainingOwed(inst: Installment, now: number): number {
  return (inst.months - periodsDue(inst, now)) * inst.perMonth
}
