import { describe, expect, it } from 'vitest'
import { budgetUsage, dailyBudget, goalPlan, monthTotals, netWorth, spendByCategory, walletBalance, walletBalances } from './calc'
import type { Transaction, Wallet } from './types'

const d = (day: number, h = 12) => new Date(2026, 10, day, h).getTime()
const W: Wallet[] = [
  { id: 1, userId: 1, name: 'เงินสด', type: 'cash', openingBalance: 100000, color: '' },
  { id: 2, userId: 1, name: 'ธนาคาร', type: 'bank', openingBalance: 500000, color: '' },
  { id: 3, userId: 1, name: 'บัตร', type: 'credit', openingBalance: 0, color: '', creditLimit: 3000000 },
]
const tx = (p: Partial<Transaction>): Transaction => ({
  userId: 1,
  kind: 'expense',
  amount: 0,
  walletId: 1,
  note: '',
  date: d(5),
  source: 'manual',
  ...p,
})
const T: Transaction[] = [
  tx({ kind: 'income', amount: 1850000, walletId: 2, categoryId: 10, date: d(1) }),
  tx({ kind: 'expense', amount: 5000, walletId: 1, categoryId: 1 }),
  tx({ kind: 'expense', amount: 20000, walletId: 3, categoryId: 2 }),
  tx({ kind: 'expense', amount: 4500, walletId: 1, categoryId: 1, date: d(9) }),
  tx({ kind: 'transfer', amount: 50000, walletId: 2, toWalletId: 1, date: d(7) }),
  tx({ kind: 'expense', amount: 99900, walletId: 1, categoryId: 1, date: new Date(2026, 9, 20).getTime() }),
]

describe('ยอดกระเป๋า', () => {
  it('คำนวณรายรับ รายจ่าย และการโอน', () => {
    expect(walletBalance(W[0], T)).toBe(100000 - 5000 - 4500 + 50000 - 99900)
    expect(walletBalance(W[1], T)).toBe(500000 + 1850000 - 50000)
  })
  it('บัตรเครดิตติดลบเมื่อใช้จ่าย', () => {
    expect(walletBalance(W[2], T)).toBe(-20000)
  })
  it('เงินสุทธิหักหนี้บัตร และการโอนไม่เปลี่ยนเงินสุทธิ', () => {
    const m = walletBalances(W, T)
    const sum = [...m.values()].reduce((a, b) => a + b, 0)
    expect(netWorth(W, T)).toBe(sum)
    const withoutTransfer = T.filter((t) => t.kind !== 'transfer')
    expect(netWorth(W, T)).toBe(netWorth(W, withoutTransfer))
  })
})

describe('รายเดือน', () => {
  it('ไม่นับ transfer เป็นรายรับ/รายจ่าย', () => {
    const r = monthTotals(T, '2026-11')
    expect(r.income).toBe(1850000)
    expect(r.expense).toBe(5000 + 20000 + 4500)
    expect(r.net).toBe(1850000 - 29500)
  })
  it('ยอดเดือนก่อนแยกกัน', () => {
    expect(monthTotals(T, '2026-10').expense).toBe(99900)
  })
  it('ยอดตามหมวดเรียงมากไปน้อย', () => {
    expect(spendByCategory(T, '2026-11')).toEqual([
      { categoryId: 2, total: 20000 },
      { categoryId: 1, total: 9500 },
    ])
    expect(spendByCategory(T, '2026-11', 'income')).toEqual([{ categoryId: 10, total: 1850000 }])
  })
  it('ซองงบเตือนเมื่อเกิน 80%', () => {
    const u = budgetUsage(
      [
        { userId: 1, categoryId: 1, month: '2026-11', limit: 10000 },
        { userId: 1, categoryId: 2, month: '2026-11', limit: 100000 },
      ],
      T,
      '2026-11',
    )
    expect(u[0].nearFull).toBe(true)
    expect(u[1].nearFull).toBe(false)
  })
})

describe('งบรายวัน', () => {
  it('(งบเดือน − ใช้ไป) ÷ วันที่เหลือ', () => {
    // พ.ย. มี 30 วัน วันที่ 9 → เหลือ 22 วันรวมวันนี้
    const r = dailyBudget({ monthBudget: 1000000, spentBeforeToday: 120000, spentToday: 29500, month: '2026-11', today: d(9) })
    expect(r.daysLeft).toBe(22)
    expect(r.perDay).toBe(40000)
    expect(r.leftToday).toBe(10500)
  })
  it('ใช้เกินงบแล้ว งบวันละเป็น 0', () => {
    const r = dailyBudget({ monthBudget: 1000, spentBeforeToday: 5000, spentToday: 0, month: '2026-11', today: d(30) })
    expect(r.perDay).toBe(0)
    expect(r.daysLeft).toBe(1)
  })
})

describe('กระปุก', () => {
  it('ออมวันละเท่าไร (ปัดขึ้นเป็นบาท)', () => {
    expect(goalPlan(1000000, 640000, 45)).toEqual({ perDay: 8000, days: 45 })
  })
})
