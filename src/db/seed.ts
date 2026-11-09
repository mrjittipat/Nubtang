import { db } from './db'
import { DEFAULT_CATEGORIES } from './defaults'
import { addMonths, monthKey, startOfDay } from '../lib/date'
import { baht } from '../lib/money'
import { quoteInstallment } from './installmentCalc'
import type { Transaction } from './types'

/** สร้างหมวดเริ่มต้นและกระเป๋าเงินสดให้ผู้ใช้ใหม่ (ถ้ายังไม่มี) */
export async function ensureUserDefaults(userId: number) {
  await db.transaction('rw', db.categories, db.wallets, async () => {
    if ((await db.categories.where('userId').equals(userId).count()) === 0) {
      await db.categories.bulkAdd(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId })))
    }
    if ((await db.wallets.where('userId').equals(userId).count()) === 0) {
      await db.wallets.add({ userId, name: 'เงินสด', type: 'cash', openingBalance: 0, color: '#2F7A4A' })
    }
  })
}

/** ตัวสุ่มแบบกำหนด seed ได้ เพื่อให้ข้อมูลตัวอย่างเหมือนเดิมทุกครั้ง */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

/** ใส่ข้อมูลตัวอย่าง: กระเป๋า 4 ใบ รายการย้อนหลัง 30 วัน งบ 4 หมวด กระปุก 2 ใบ ผ่อน 2 รายการ */
export async function seedDemoData(userId: number, now = Date.now()) {
  await ensureUserDefaults(userId)
  const cats = await db.categories.where('userId').equals(userId).toArray()
  const cat = (name: string, kind: 'income' | 'expense' = 'expense') =>
    cats.find((c) => c.name === name && c.kind === kind)!.id!

  await db.transaction('rw', [db.wallets, db.transactions, db.budgets, db.goals, db.installments, db.bills], async () => {
    // ล้างกระเป๋าเดิมที่ว่างอยู่ (เงินสดเริ่มต้น) แล้วสร้างชุดตัวอย่าง
    const oldWallets = await db.wallets.where('userId').equals(userId).toArray()
    const txCount = await db.transactions.where('userId').equals(userId).count()
    if (txCount === 0) await db.wallets.bulkDelete(oldWallets.map((w) => w.id!))

    const cash = (await db.wallets.add({ userId, name: 'เงินสด', type: 'cash', openingBalance: baht(6000), color: '#2F7A4A' })) as number
    const bank = (await db.wallets.add({ userId, name: 'บัญชีธนาคาร', type: 'bank', openingBalance: baht(3000), color: '#1F5AA6' })) as number
    const ewallet = (await db.wallets.add({ userId, name: 'e-Wallet', type: 'ewallet', openingBalance: baht(2200), color: '#6B46A8' })) as number
    const credit = (await db.wallets.add({
      userId,
      name: 'บัตรเครดิต',
      type: 'credit',
      openingBalance: 0,
      color: '#B5531A',
      creditLimit: baht(30000),
      statementDay: 25,
      dueDay: 10,
    })) as number

    const r = rng(20261109)
    const today = startOfDay(now)
    const txs: Transaction[] = []
    const at = (daysAgo: number, h: number, m: number) => today - daysAgo * 86400000 + (h * 60 + m) * 60000
    const add = (t: Omit<Transaction, 'userId' | 'source'>) => {
      if (t.date <= now) txs.push({ ...t, userId, source: 'manual' })
    }

    const foods = ['ข้าวมันไก่', 'กะเพราหมูกรอบ', 'ก๋วยเตี๋ยวเรือ', 'ข้าวผัด', 'ส้มตำไก่ย่าง', 'โจ๊กหมู', 'ข้าวขาหมู']
    const drinks = ['ชานมไข่มุก', 'กาแฟเย็น', 'ชาไทย', 'โกโก้ปั่น']
    for (let d = 30; d >= 0; d--) {
      const date = new Date(today - d * 86400000)
      // อาหาร 2 มื้อ + เครื่องดื่ม
      add({ kind: 'expense', amount: baht(45 + Math.floor(r() * 5) * 10), walletId: cash, categoryId: cat('อาหาร'), note: foods[Math.floor(r() * foods.length)], date: at(d, 12, 10) })
      if (r() < 0.7)
        add({ kind: 'expense', amount: baht(40 + Math.floor(r() * 4) * 5), walletId: ewallet, categoryId: cat('อาหาร'), note: drinks[Math.floor(r() * drinks.length)], date: at(d, 15, 40) })
      if (r() < 0.6)
        add({ kind: 'expense', amount: baht(60 + Math.floor(r() * 6) * 10), walletId: cash, categoryId: cat('อาหาร'), note: foods[Math.floor(r() * foods.length)], date: at(d, 19, 0) })
      // เดินทาง
      if (d % 5 === 0) add({ kind: 'expense', amount: baht(200), walletId: credit, categoryId: cat('เดินทาง'), note: 'เติมน้ำมัน', date: at(d, 17, 5) })
      else if (r() < 0.5) add({ kind: 'expense', amount: baht(30 + Math.floor(r() * 3) * 10), walletId: ewallet, categoryId: cat('เดินทาง'), note: 'รถไฟฟ้า', date: at(d, 8, 20) })
      // ช้อปปิ้ง / บันเทิง
      if (r() < 0.15) add({ kind: 'expense', amount: baht(150 + Math.floor(r() * 8) * 50), walletId: credit, categoryId: cat('ช้อปปิ้ง'), note: 'ช้อปออนไลน์', date: at(d, 21, 15) })
      if (date.getDay() === 6) add({ kind: 'expense', amount: baht(220), walletId: credit, categoryId: cat('บันเทิง'), note: 'ดูหนัง', date: at(d, 20, 0) })
      // รายรับต้นเดือน + บิล
      if (date.getDate() === 1) {
        add({ kind: 'income', amount: baht(18500), walletId: bank, categoryId: cat('เงินเดือน', 'income'), note: 'เงินเดือน', date: at(d, 9, 0) })
        add({ kind: 'expense', amount: baht(3500), walletId: bank, categoryId: cat('บิล/ค่าน้ำไฟ'), note: 'ค่าหอพัก', date: at(d, 10, 0) })
      }
      if (date.getDate() === 5) add({ kind: 'expense', amount: baht(480), walletId: bank, categoryId: cat('บิล/ค่าน้ำไฟ'), note: 'ค่าไฟ', date: at(d, 11, 0) })
      if (date.getDate() === 7)
        add({ kind: 'transfer', amount: baht(500), walletId: bank, toWalletId: cash, note: 'ถอนเป็นเงินสด', date: at(d, 13, 0) })
      if (d % 9 === 0) add({ kind: 'income', amount: baht(350), walletId: bank, categoryId: cat('รายได้เสริม', 'income'), note: 'ขายของออนไลน์', date: at(d, 18, 30) })
      if (d === 12) add({ kind: 'expense', amount: baht(320), walletId: cash, categoryId: cat('สุขภาพ'), note: 'ซื้อยา', date: at(d, 16, 0) })
      if (d === 20) add({ kind: 'expense', amount: baht(259), walletId: ewallet, categoryId: cat('การเรียน'), note: 'หนังสือ', date: at(d, 14, 0) })
      if (d === 3) add({ kind: 'income', amount: baht(500), walletId: ewallet, categoryId: cat('อั่งเปา/ของขวัญ', 'income'), note: 'แม่ให้ค่าขนม', date: at(d, 10, 30) })
    }
    await db.transactions.bulkAdd(txs)

    const month = monthKey(now)
    await db.budgets.bulkAdd([
      { userId, categoryId: cat('อาหาร'), month, limit: baht(5000) },
      { userId, categoryId: cat('เดินทาง'), month, limit: baht(2000) },
      { userId, categoryId: cat('ช้อปปิ้ง'), month, limit: baht(2000) },
      { userId, categoryId: cat('บันเทิง'), month, limit: baht(1000) },
    ])

    await db.goals.bulkAdd([
      { userId, name: 'ทริปเที่ยวทะเล', target: baht(10000), saved: baht(6400), icon: 'Umbrella', deadline: today + 45 * 86400000 },
      { userId, name: 'หูฟังใหม่', target: baht(3500), saved: baht(1200), icon: 'Headphones', deadline: today + 60 * 86400000 },
    ])

    const phone = quoteInstallment(baht(9000), 10, 0)
    const washer = quoteInstallment(baht(4080), 6, 0)
    await db.installments.bulkAdd([
      { userId, name: 'โทรศัพท์มือถือ', price: baht(9000), months: 10, monthlyRate: 0, perMonth: phone.perMonth, walletId: credit, startMonth: addMonths(month, -4), chargeDay: 10 },
      { userId, name: 'เครื่องซักผ้า', price: baht(4080), months: 6, monthlyRate: 0, perMonth: washer.perMonth, walletId: credit, startMonth: addMonths(month, -2), chargeDay: 10 },
    ])

    await db.bills.add({ userId, name: 'ค่าเน็ตมือถือ', amount: baht(299), dueDay: 12, categoryId: cat('บิล/ค่าน้ำไฟ'), walletId: bank })
  })
}
