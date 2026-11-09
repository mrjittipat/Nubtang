export type WalletType = 'cash' | 'bank' | 'ewallet' | 'credit'
export type CategoryKind = 'income' | 'expense'
export type TxKind = 'income' | 'expense' | 'transfer'
export type TxSource = 'manual' | 'quick' | 'slip'

export interface User {
  id?: number
  nickname: string
  email: string
  passwordHash: string
  salt: string
}

export interface Wallet {
  id?: number
  userId: number
  name: string
  type: WalletType
  /** สตางค์ (บัตรเครดิตเป็นค่าติดลบเมื่อมีหนี้) */
  openingBalance: number
  color: string
  creditLimit?: number
  statementDay?: number
  dueDay?: number
}

export interface Category {
  id?: number
  userId: number
  name: string
  kind: CategoryKind
  /** ชื่อไอคอน lucide เช่น "Soup" */
  icon: string
  color: string
}

export interface Transaction {
  id?: number
  userId: number
  kind: TxKind
  /** สตางค์ เป็นบวกเสมอ */
  amount: number
  walletId: number
  toWalletId?: number
  categoryId?: number
  note: string
  /** epoch ms */
  date: number
  source: TxSource
  slipRef?: string
  installmentId?: number
  /** งวดที่ (เริ่ม 1) ของรายการผ่อน */
  installmentNo?: number
}

export interface Budget {
  id?: number
  userId: number
  categoryId: number
  /** YYYY-MM */
  month: string
  /** สตางค์ */
  limit: number
}

export interface Goal {
  id?: number
  userId: number
  name: string
  target: number
  saved: number
  icon: string
  /** epoch ms ของวันที่ตั้งใจให้ถึงเป้า */
  deadline?: number
}

export interface Installment {
  id?: number
  userId: number
  name: string
  /** ราคาเต็ม สตางค์ */
  price: number
  months: number
  /** ดอกเบี้ยคงที่ % ต่อเดือน เช่น 0.8 */
  monthlyRate: number
  /** ยอดต่องวด สตางค์ */
  perMonth: number
  walletId: number
  /** YYYY-MM งวดแรก */
  startMonth: string
  chargeDay: number
}

/** บิลรายเดือน (เพิ่มนอกเหนือจากแผน เพื่อใช้กับการ์ดบิลใกล้ครบกำหนด) */
export interface Bill {
  id?: number
  userId: number
  name: string
  amount: number
  dueDay: number
  categoryId?: number
  walletId?: number
  /** YYYY-MM ที่จ่ายล่าสุด */
  lastPaidMonth?: string
}
