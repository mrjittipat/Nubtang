import { describe, expect, it } from 'vitest'
import { nextPeriod, pendingInstallmentCharges, periodsDue, quoteInstallment, remainingOwed } from './installmentCalc'
import type { Installment, Transaction } from './types'

const inst: Installment = {
  id: 7,
  userId: 1,
  name: 'มือถือ',
  price: 900000,
  months: 10,
  monthlyRate: 0,
  perMonth: 90000,
  walletId: 4,
  startMonth: '2026-07',
  chargeDay: 10,
}

describe('คำนวณผ่อน', () => {
  it('ผ่อน 0%', () => {
    expect(quoteInstallment(1200000, 10, 0)).toEqual({ perMonth: 120000, total: 1200000, interest: 0 })
  })
  it('ดอกเบี้ยคงที่ 0.8%/เดือน ปัดขึ้นเป็นบาท', () => {
    // ดอกเบี้ย 12,000 × 0.8% × 10 = 960 → งวดละ 1,296
    expect(quoteInstallment(1200000, 10, 0.8)).toEqual({ perMonth: 129600, total: 1296000, interest: 96000 })
    // 10,000 × 0.8% × 3 = 240 → 10,240/3 = 3,413.33 → 3,414
    expect(quoteInstallment(1000000, 3, 0.8).perMonth).toBe(341400)
  })
})

describe('งวดผ่อนอัตโนมัติ', () => {
  const now = new Date(2026, 10, 9, 20).getTime() // 9 พ.ย. 2569

  it('นับงวดที่ถึงวันตัดแล้ว', () => {
    expect(periodsDue(inst, now)).toBe(4) // ก.ค. ส.ค. ก.ย. ต.ค.
    expect(new Date(nextPeriod(inst, now)!).getMonth()).toBe(10)
    expect(remainingOwed(inst, now)).toBe(6 * 90000)
  })

  it('สร้างรายจ่ายงวดที่ยังไม่มี', () => {
    const out = pendingInstallmentCharges(inst, [], now)
    expect(out.map((t) => t.installmentNo)).toEqual([1, 2, 3, 4])
    expect(out.every((t) => t.walletId === 4 && t.kind === 'expense' && t.amount === 90000)).toBe(true)
  })

  it('ไม่สร้างซ้ำเมื่อเปิดแอปอีกครั้ง', () => {
    const first = pendingInstallmentCharges(inst, [], now)
    const second = pendingInstallmentCharges(inst, first, now)
    expect(second).toEqual([])
  })

  it('สร้างเฉพาะงวดที่ขาด', () => {
    const existing: Transaction[] = pendingInstallmentCharges(inst, [], now).filter((t) => t.installmentNo !== 2)
    expect(pendingInstallmentCharges(inst, existing, now).map((t) => t.installmentNo)).toEqual([2])
  })

  it('ไม่เกินจำนวนงวด และวันตัด 31 ปัดเป็นวันสุดท้ายของเดือน', () => {
    const later = new Date(2028, 0, 1).getTime()
    expect(pendingInstallmentCharges(inst, [], later)).toHaveLength(10)
    const i31 = { ...inst, chargeDay: 31, startMonth: '2026-02', months: 1 }
    const t = pendingInstallmentCharges(i31, [], later)[0]
    expect(new Date(t.date).getDate()).toBe(28)
  })
})
