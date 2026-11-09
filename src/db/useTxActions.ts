import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { db } from './db'
import { useToast } from '../components/Toast'
import type { Transaction, Wallet } from './types'

/** กระเป๋าเริ่มต้น: รายจ่ายใช้เงินสด รายรับเข้าบัญชีธนาคาร */
export function defaultWalletId(wallets: Wallet[], kind: 'income' | 'expense'): number | undefined {
  const pref = kind === 'income' ? ['bank', 'ewallet', 'cash'] : ['cash', 'ewallet', 'bank', 'credit']
  for (const t of pref) {
    const w = wallets.find((x) => x.type === t)
    if (w) return w.id
  }
  return wallets[0]?.id
}

export function useTxActions() {
  const toast = useToast()
  const nav = useNavigate()

  const remove = useCallback(
    async (tx: Transaction) => {
      await db.transactions.delete(tx.id!)
      toast.show('ลบรายการแล้ว', {
        actionLabel: 'เลิกทำ',
        onAction: () => void db.transactions.put(tx),
      })
    },
    [toast],
  )

  const edit = useCallback(
    (tx: Transaction) => {
      if (tx.kind === 'transfer') {
        toast.show('รายการโอนแก้ไม่ได้ ปัดซ้ายเพื่อลบแล้วโอนใหม่นะ')
        return
      }
      nav(`/add?id=${tx.id}`)
    },
    [nav, toast],
  )

  return { remove, edit }
}
