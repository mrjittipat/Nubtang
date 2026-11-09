/** ฟังก์ชันคำนวณแบบ pure ไม่แตะฐานข้อมูล */
import { daysInMonth, monthRange } from '../lib/date'
import type { Budget, Transaction, Wallet } from './types'

/** ยอดคงเหลือของกระเป๋า (สตางค์) */
export function walletBalance(wallet: Wallet, txs: Transaction[]): number {
  let bal = wallet.openingBalance
  for (const t of txs) {
    if (t.kind === 'income' && t.walletId === wallet.id) bal += t.amount
    else if (t.kind === 'expense' && t.walletId === wallet.id) bal -= t.amount
    else if (t.kind === 'transfer') {
      if (t.walletId === wallet.id) bal -= t.amount
      if (t.toWalletId === wallet.id) bal += t.amount
    }
  }
  return bal
}

/** ยอดคงเหลือทุกกระเป๋า: Map<walletId, สตางค์> */
export function walletBalances(wallets: Wallet[], txs: Transaction[]): Map<number, number> {
  const m = new Map<number, number>()
  for (const w of wallets) m.set(w.id!, walletBalance(w, txs))
  return m
}

/** เงินสุทธิ = รวมทุกกระเป๋า (บัตรเครดิตติดลบอยู่แล้ว จึงหักหนี้ออกเอง) */
export function netWorth(wallets: Wallet[], txs: Transaction[]): number {
  let sum = 0
  for (const v of walletBalances(wallets, txs).values()) sum += v
  return sum
}

export function inMonth(t: Transaction, month: string): boolean {
  const [a, b] = monthRange(month)
  return t.date >= a && t.date < b
}

/** รายรับ/รายจ่ายของเดือน (ไม่นับ transfer) */
export function monthTotals(txs: Transaction[], month: string): { income: number; expense: number; net: number } {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (!inMonth(t, month)) continue
    if (t.kind === 'income') income += t.amount
    else if (t.kind === 'expense') expense += t.amount
  }
  return { income, expense, net: income - expense }
}

/** ยอดตามหมวดของเดือน เรียงมากไปน้อย */
export function spendByCategory(
  txs: Transaction[],
  month: string,
  kind: 'income' | 'expense' = 'expense',
): { categoryId: number; total: number }[] {
  const m = new Map<number, number>()
  for (const t of txs) {
    if (t.kind !== kind || !inMonth(t, month)) continue
    const c = t.categoryId ?? 0
    m.set(c, (m.get(c) ?? 0) + t.amount)
  }
  return [...m.entries()].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total)
}

/**
 * งบรายวัน = (งบเดือน − ใช้ไป) ÷ จำนวนวันที่เหลือ (นับวันนี้ด้วย)
 * ใช้ "ใช้ไป" ก่อนวันนี้ เพื่อให้งบของวันนี้คงที่ทั้งวัน แล้วคืน "ใช้ได้อีกวันนี้" แยก
 */
export function dailyBudget(params: {
  monthBudget: number
  spentBeforeToday: number
  spentToday: number
  month: string
  today: number
}): { perDay: number; leftToday: number; daysLeft: number } {
  const { monthBudget, spentBeforeToday, spentToday, month, today } = params
  const daysLeft = daysInMonth(month) - new Date(today).getDate() + 1
  const remain = Math.max(0, monthBudget - spentBeforeToday)
  // ปัดลงเป็นบาทเต็ม
  const perDay = daysLeft > 0 ? Math.floor(remain / daysLeft / 100) * 100 : 0
  return { perDay, leftToday: perDay - spentToday, daysLeft }
}

/** ยอดใช้ของแต่ละซองงบในเดือน */
export function budgetUsage(budgets: Budget[], txs: Transaction[], month: string) {
  const spent = new Map(spendByCategory(txs, month).map((x) => [x.categoryId, x.total]))
  return budgets
    .filter((b) => b.month === month)
    .map((b) => {
      const used = spent.get(b.categoryId) ?? 0
      const ratio = b.limit > 0 ? used / b.limit : 0
      return { budget: b, used, ratio, nearFull: ratio >= 0.8 }
    })
}

/** ออมวันละเท่าไรถึงเป้าใน n วัน */
export function goalPlan(target: number, saved: number, days: number): { perDay: number; days: number } {
  const remain = Math.max(0, target - saved)
  if (days <= 0) return { perDay: remain, days: 0 }
  return { perDay: Math.ceil(remain / days / 100) * 100, days }
}
