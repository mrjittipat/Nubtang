/** การเขียน/อ่านฐานข้อมูลที่ใช้หลายหน้า */
import { db } from './db'
import { pendingInstallmentCharges } from './installmentCalc'
import type { Transaction } from './types'

/** สร้างรายจ่ายงวดผ่อนที่ถึงวันตัดแล้ว (เรียกทุกครั้งที่เปิดแอป) ไม่สร้างซ้ำ */
export async function runAutoCharges(userId: number, now = Date.now()) {
  await db.transaction('rw', db.installments, db.transactions, db.categories, async () => {
    const insts = await db.installments.where('userId').equals(userId).toArray()
    if (!insts.length) return
    const cats = await db.categories.where('userId').equals(userId).toArray()
    const catId =
      cats.find((c) => c.kind === 'expense' && c.name === 'ช้อปปิ้ง')?.id ??
      cats.find((c) => c.kind === 'expense')?.id
    for (const inst of insts) {
      const existing = await db.transactions.where('installmentId').equals(inst.id!).toArray()
      const add = pendingInstallmentCharges(inst, existing, now, catId)
      if (add.length) await db.transactions.bulkAdd(add)
    }
  })
}

export async function addTransaction(t: Transaction): Promise<number> {
  return (await db.transactions.add(t)) as number
}

export async function findSlipRef(userId: number, slipRef: string): Promise<Transaction | undefined> {
  if (!slipRef) return undefined
  return db.transactions
    .where('slipRef')
    .equals(slipRef)
    .filter((t) => t.userId === userId)
    .first()
}

/** ลบข้อมูลทั้งหมดของผู้ใช้ (ยกเว้นบัญชีผู้ใช้) */
export async function clearUserData(userId: number) {
  const tables = [db.wallets, db.categories, db.transactions, db.budgets, db.goals, db.installments, db.bills]
  await db.transaction('rw', tables, async () => {
    for (const t of tables) await t.where('userId').equals(userId).delete()
  })
}
