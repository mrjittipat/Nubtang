import type { Category, Transaction, Wallet } from '../db/types'
import { dayKey, hhmm } from './date'
import { satangToBahtString } from './money'

const KIND: Record<string, string> = { income: 'รายรับ', expense: 'รายจ่าย', transfer: 'โอนภายใน' }

function cell(v: string | number) {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** สร้าง CSV (มี BOM ให้ Excel อ่านภาษาไทยได้) */
export function toCsv(txs: Transaction[], cats: Map<number, Category>, wallets: Map<number, Wallet>): string {
  const head = ['วันที่', 'เวลา', 'ประเภท', 'จำนวนเงิน (บาท)', 'หมวด', 'กระเป๋า', 'โอนไปกระเป๋า', 'บันทึก', 'ที่มา']
  const rows = [...txs]
    .sort((a, b) => a.date - b.date)
    .map((t) => [
      dayKey(t.date),
      hhmm(t.date),
      KIND[t.kind],
      satangToBahtString(t.amount).replace(/,/g, ''),
      t.categoryId != null ? cats.get(t.categoryId)?.name ?? '' : '',
      wallets.get(t.walletId)?.name ?? '',
      t.toWalletId != null ? wallets.get(t.toWalletId)?.name ?? '' : '',
      t.note,
      t.source,
    ])
  return '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
