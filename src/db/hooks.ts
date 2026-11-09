import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from './db'
import { useUserId } from '../auth/AuthContext'
import type { Category, Transaction, Wallet } from './types'

const EMPTY: never[] = []

export function useWallets(): Wallet[] {
  const uid = useUserId()
  return useLiveQuery(() => db.wallets.where('userId').equals(uid).toArray(), [uid]) ?? EMPTY
}

export function useCategories(): Category[] {
  const uid = useUserId()
  return useLiveQuery(() => db.categories.where('userId').equals(uid).toArray(), [uid]) ?? EMPTY
}

/** ทุกรายการของผู้ใช้ เรียงใหม่ → เก่า; undefined ระหว่างโหลด */
export function useTransactionsRaw(): Transaction[] | undefined {
  const uid = useUserId()
  return useLiveQuery(
    () => db.transactions.where('[userId+date]').between([uid, -Infinity], [uid, Infinity]).reverse().toArray(),
    [uid],
  )
}

export function useTransactions(): Transaction[] {
  return useTransactionsRaw() ?? EMPTY
}

export function useCategoryMap(): Map<number, Category> {
  const cats = useCategories()
  return useMemo(() => new Map(cats.map((c) => [c.id!, c])), [cats])
}

export function useWalletMap(): Map<number, Wallet> {
  const ws = useWallets()
  return useMemo(() => new Map(ws.map((w) => [w.id!, w])), [ws])
}
