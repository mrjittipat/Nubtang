import Dexie, { type EntityTable } from 'dexie'
import type { Bill, Budget, Category, Goal, Installment, Transaction, User, Wallet } from './types'

export class NubtungDB extends Dexie {
  users!: EntityTable<User, 'id'>
  wallets!: EntityTable<Wallet, 'id'>
  categories!: EntityTable<Category, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  goals!: EntityTable<Goal, 'id'>
  installments!: EntityTable<Installment, 'id'>
  bills!: EntityTable<Bill, 'id'>

  constructor(name = 'nubtung') {
    super(name)
    this.version(1).stores({
      users: '++id, &email',
      wallets: '++id, userId',
      categories: '++id, userId, [userId+kind]',
      transactions: '++id, userId, [userId+date], walletId, slipRef, installmentId',
      budgets: '++id, userId, [userId+month]',
      goals: '++id, userId',
      installments: '++id, userId',
      bills: '++id, userId',
    })
  }
}

export const db = new NubtungDB()
