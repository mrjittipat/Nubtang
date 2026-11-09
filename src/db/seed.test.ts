import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { seedDemoData } from './seed'
import { monthTotals } from './calc'

describe('seedDemoData', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('สร้างข้อมูลตัวอย่างครบชุด', async () => {
    const now = new Date(2026, 10, 9, 20, 0).getTime()
    await seedDemoData(1, now)
    const wallets = await db.wallets.where('userId').equals(1).toArray()
    expect(wallets.map((w) => w.type)).toEqual(['cash', 'bank', 'ewallet', 'credit'])
    expect(await db.categories.where('userId').equals(1).count()).toBe(12)
    expect(await db.budgets.count()).toBe(4)
    expect((await db.goals.toArray()).map((g) => g.name)).toEqual(['ทริปเที่ยวทะเล', 'หูฟังใหม่'])
    const inst = await db.installments.toArray()
    expect(inst.map((i) => [i.perMonth, i.months])).toEqual([
      [90000, 10],
      [68000, 6],
    ])
    const txs = await db.transactions.toArray()
    expect(txs.length).toBeGreaterThan(50)
    expect(txs.every((t) => t.date <= now && t.date >= now - 31 * 86400000)).toBe(true)
    expect(monthTotals(txs, '2026-11').income).toBeGreaterThanOrEqual(1850000)
  })
})
