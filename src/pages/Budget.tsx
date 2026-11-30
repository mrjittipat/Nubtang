import { useEffect, useMemo, useRef, useState, type DragEvent, type TouchEvent } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownToLine, ArrowUpFromLine, CalendarDays, GripVertical, History, Plus, PiggyBank as PiggyIcon } from 'lucide-react'
import { db } from '../db/db'
import { useUserId } from '../auth/AuthContext'
import { useCategories, useTransactions, useWalletMap, useWallets } from '../db/hooks'
import { budgetUsage, goalPlan, walletBalances } from '../db/calc'
import { WALLET_STYLE } from '../db/defaults'
import { defaultWalletId } from '../db/useTxActions'
import { addMonths, daysInMonth, monthKey, startOfDay, dateInMonth, thaiDate } from '../lib/date'
import { fmt, parseBaht, satangToBahtString } from '../lib/money'
import { triggerCoinBurst } from '../lib/celebrate'
import { GOAL_ICONS, Icon } from '../components/Icon'
import { MoneyInput } from '../components/MoneyInput'
import { usePrivacy } from '../components/PrivacyContext'
import { Button, Card, EmptyState, Field, Mascot, ProgressBar, Segmented, SelectField, Sheet } from '../components/ui'
import { useToast } from '../components/Toast'
import type { Bill, Budget as BudgetT, Goal } from '../db/types'
import { Page } from '../components/AppShell'

const DAY = 86400000

function GoalCard({
  goal,
  dark,
  onDeposit,
  onWithdraw,
  onHistory,
  dragging,
  dragOver,
  dragWalletName,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  goal: Goal
  dark: boolean
  onDeposit: () => void
  onWithdraw: () => void
  onHistory: () => void
  dragging: boolean
  dragOver: boolean
  dragWalletName?: string
  onDragOver: (e: DragEvent<HTMLDivElement>) => void
  onDragLeave: (e: DragEvent<HTMLDivElement>) => void
  onDrop: (e: DragEvent<HTMLDivElement>) => void
}) {
  const today = startOfDay(Date.now())
  const { maskCls } = usePrivacy()
  const hasTarget = goal.target > 0
  const daysLeft = hasTarget && goal.deadline ? Math.max(0, Math.ceil((goal.deadline - today) / DAY)) : 0
  const plan = hasTarget ? goalPlan(goal.target, goal.saved, daysLeft) : null
  const done = hasTarget && goal.saved >= goal.target
  return (
    <div
      data-goal-id={goal.id}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`relative flex flex-col rounded-[24px] p-4 transition-all duration-200 ${
        dark
          ? 'hero-choco text-white'
          : 'border border-line/75 bg-card text-choco shadow-[0_4px_20px_rgba(74,37,17,0.05)]'
      } ${
        dragOver
          ? 'scale-[1.02] ring-4 ring-squirrel'
          : dragging
            ? 'ring-2 ring-dashed ring-squirrel/70'
            : 'hover:-translate-y-0.5'
      }`}
    >
      {dragOver && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 rounded-[24px] bg-choco/85 px-3 text-center text-white">
          <ArrowDownToLine size={28} className="text-coin" aria-hidden />
          <p className="font-head text-[15px] font-semibold">วางเพื่อย้ายเงินเข้ากระปุก</p>
          {dragWalletName && <p className="text-xs text-white/80">จาก {dragWalletName}</p>}
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-11 w-11 items-center justify-center rounded-2xl text-choco ${dark ? 'bg-coin' : 'bg-coin-soft'}`}>
          <Icon name={goal.icon} size={22} />
        </span>
        <div className="flex items-center gap-1">
          {goal.saved > 0 && (
            <button
              type="button"
              onClick={onWithdraw}
              aria-label={`แคะกระปุก ${goal.name}`}
              title="แคะกระปุก / ถอนเงิน"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${
                dark ? 'bg-white/10 text-white/85 hover:bg-white/20' : 'bg-sand/70 text-choco hover:bg-sand'
              }`}
            >
              <ArrowUpFromLine size={16} aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={onHistory}
            aria-label={`ประวัติกระปุก ${goal.name}`}
            title="ประวัติการหยอด/ถอน"
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${
              dark ? 'bg-white/10 text-white/85 hover:bg-white/20' : 'bg-sand/70 text-choco hover:bg-sand'
            }`}
          >
            <History size={16} aria-hidden />
          </button>
        </div>
      </div>
      <p className="mt-3 truncate font-head text-[17px] font-semibold">{goal.name}</p>
      <p className={`mt-1 flex flex-wrap items-baseline gap-x-1 font-head tabular ${maskCls}`}>
        <span className="text-[19px] font-bold sm:text-[22px]">{fmt(goal.saved)}</span>
        {hasTarget && <span className={`text-xs whitespace-nowrap sm:text-sm ${dark ? 'text-white/75' : 'text-muted'}`}>/ {fmt(goal.target)}</span>}
      </p>
      {hasTarget && (
        <div className="mt-2">
          <ProgressBar
            value={goal.saved / goal.target}
            color={dark ? '#F5C518' : '#2F7A4A'}
            track={dark ? 'rgba(255,255,255,0.18)' : '#F6E6CF'}
            label={`ความคืบหน้า ${goal.name}`}
          />
        </div>
      )}
      <p className={`mt-2 flex-1 text-[13px] leading-snug ${dark ? 'text-white/80' : 'text-muted'}`}>
        {!hasTarget
          ? 'กระปุกออมปกติ · ไม่กำหนดเป้าหมาย'
          : done
            ? 'ถึงเป้าแล้ว เก่งมาก!'
            : daysLeft > 0 && plan
              ? `ออมวันละ ${fmt(plan.perDay)} ถึงเป้าใน ${daysLeft} วัน`
              : `ขาดอีก ${fmt(goal.target - goal.saved)}`}
      </p>
      <button
        type="button"
        onClick={onDeposit}
        className={`mt-3 min-h-[44px] rounded-2xl font-head text-[15px] font-semibold ${dark ? 'bg-white/12 text-white' : 'bg-sand text-choco'}`}
      >
        หยอดเงิน
      </button>
    </div>
  )
}

export default function Budget() {
  const uid = useUserId()
  const toast = useToast()
  const { maskCls } = usePrivacy()
  const txs = useTransactions()
  const cats = useCategories()
  const wallets = useWallets()
  const walletMap = useWalletMap()
  const now = Date.now()
  const month = monthKey(now)
  const goals = useLiveQuery(() => db.goals.where('userId').equals(uid).toArray(), [uid])
  const budgets = useLiveQuery(() => db.budgets.where('[userId+month]').equals([uid, month]).toArray(), [uid, month]) ?? []
  const bills = useLiveQuery(() => db.bills.where('userId').equals(uid).toArray(), [uid]) ?? []
  const expenseCats = cats.filter((c) => c.kind === 'expense')
  const catName = (id?: number) => cats.find((c) => c.id === id)?.name ?? 'ไม่ระบุหมวด'

  // งบเดือนใหม่: ยกซองงบจากเดือนก่อนมาให้อัตโนมัติ
  useEffect(() => {
    if (uid < 0) return
    void db.transaction('rw', db.budgets, async () => {
      const has = await db.budgets.where('[userId+month]').equals([uid, month]).count()
      if (has) return
      const prev = await db.budgets.where('[userId+month]').equals([uid, addMonths(month, -1)]).toArray()
      if (prev.length) await db.budgets.bulkAdd(prev.map(({ id: _id, ...b }) => ({ ...b, month })))
    })
  }, [uid, month])

  const usage = useMemo(() => budgetUsage(budgets, txs, month), [budgets, txs, month])
  const balances = useMemo(() => walletBalances(wallets, txs), [wallets, txs])
  const daysLeft = daysInMonth(month) - new Date(now).getDate() + 1

  // ---- ลากวางจากกระเป๋าเข้ากระปุก (รองรับทั้งเมาส์บนคอมและสัมผัสมือถือ) ----
  const [draggingWalletId, setDraggingWalletId] = useState<number | null>(null)
  const [dropGoalId, setDropGoalId] = useState<number | null>(null)
  const [touchPos, setTouchPos] = useState<{ x: number; y: number } | null>(null)
  const touchStartRef = useRef<{ walletId: number; x: number; y: number; active: boolean } | null>(null)
  const draggingWallet = wallets.find((w) => w.id === draggingWalletId)

  function goalIdAtPoint(x: number, y: number): number | null {
    const els = document.elementsFromPoint(x, y)
    for (const el of els) {
      const target = (el as HTMLElement).closest?.('[data-goal-id]') as HTMLElement | null
      if (target?.dataset.goalId) return Number(target.dataset.goalId)
    }
    return null
  }

  function onWalletTouchStart(e: TouchEvent<HTMLDivElement>, walletId: number) {
    const t = e.touches[0]
    if (!t) return
    touchStartRef.current = { walletId, x: t.clientX, y: t.clientY, active: false }
  }

  function onWalletTouchMove(e: TouchEvent<HTMLDivElement>) {
    const s = touchStartRef.current
    const t = e.touches[0]
    if (!s || !t) return
    if (!s.active) {
      if (Math.hypot(t.clientX - s.x, t.clientY - s.y) < 8) return
      s.active = true
      setDraggingWalletId(s.walletId)
    }
    setTouchPos({ x: t.clientX, y: t.clientY })
    setDropGoalId(goalIdAtPoint(t.clientX, t.clientY))
  }

  function onWalletTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const s = touchStartRef.current
    touchStartRef.current = null
    if (!s?.active) return
    const t = e.changedTouches[0]
    const targetGoalId = t ? goalIdAtPoint(t.clientX, t.clientY) : dropGoalId
    setDraggingWalletId(null)
    setDropGoalId(null)
    setTouchPos(null)
    if (targetGoalId != null) {
      const g = goals?.find((x) => x.id === targetGoalId)
      if (g) openDeposit(g, s.walletId)
    }
  }

  function onWalletTouchCancel() {
    touchStartRef.current = null
    setDraggingWalletId(null)
    setDropGoalId(null)
    setTouchPos(null)
  }

  // ---- กระปุก ----
  const [goalSheet, setGoalSheet] = useState(false)
  const [gMode, setGMode] = useState<'target' | 'normal'>('target')
  const [gName, setGName] = useState('')
  const [gTarget, setGTarget] = useState('')
  const [gDays, setGDays] = useState('90')
  const [gIcon, setGIcon] = useState(GOAL_ICONS[0])
  async function createGoal() {
    if (!gName.trim()) {
      toast.show('ใส่ชื่อกระปุกก่อนนะ', { tone: 'error' })
      return
    }
    if (gMode === 'target') {
      const target = parseBaht(gTarget) ?? 0
      if (target <= 0) {
        toast.show('ใส่ยอดเป้าหมายให้ครบก่อนนะ', { tone: 'error' })
        return
      }
      const days = Math.max(1, Number(gDays) || 90)
      await db.goals.add({ userId: uid, name: gName.trim(), target, saved: 0, icon: gIcon, deadline: startOfDay(now) + days * DAY })
    } else {
      await db.goals.add({ userId: uid, name: gName.trim(), target: 0, saved: 0, icon: gIcon })
    }
    setGoalSheet(false)
    setGName('')
    setGTarget('')
    toast.show('สร้างกระปุกใหม่แล้ว')
  }

  const [depositGoal, setDepositGoal] = useState<Goal | null>(null)
  const [goalTab, setGoalTab] = useState<'deposit' | 'withdraw' | 'history'>('deposit')
  const [depositWalletId, setDepositWalletId] = useState<number | ''>('')
  const [withdrawWalletId, setWithdrawWalletId] = useState<number | ''>('')
  const [depAmt, setDepAmt] = useState('')
  const fundedWallets = wallets.filter((w) => w.type !== 'credit' && (balances.get(w.id!) ?? 0) > 0)
  const nonCreditWallets = wallets.filter((w) => w.type !== 'credit')
  const selectedDepositWallet = depositWalletId !== '' ? wallets.find((w) => w.id === depositWalletId) : undefined
  const selectedDepositBalance = selectedDepositWallet ? (balances.get(selectedDepositWallet.id!) ?? 0) : null
  const selectedWithdrawWallet = withdrawWalletId !== '' ? wallets.find((w) => w.id === withdrawWalletId) : undefined

  const goalHistory = useMemo(() => {
    if (!depositGoal) return []
    const depPrefix = `หยอดกระปุก · ${depositGoal.name}`
    const wdrPrefix = `ถอนจากกระปุก · ${depositGoal.name}`
    return txs
      .filter((t) => t.kind === 'transfer' && (t.note === depPrefix || t.note === wdrPrefix))
      .sort((a, b) => b.date - a.date)
  }, [txs, depositGoal])

  function openGoalModal(g: Goal, tab: 'deposit' | 'withdraw' | 'history' = 'deposit', walletId?: number) {
    setDepositGoal(g)
    setGoalTab(tab)
    setDepositWalletId(walletId ?? fundedWallets[0]?.id ?? '')
    setWithdrawWalletId(nonCreditWallets[0]?.id ?? '')
    setDepAmt('')
  }

  function openDeposit(g: Goal, walletId?: number) {
    openGoalModal(g, 'deposit', walletId)
  }

  async function withdraw() {
    const amt = parseBaht(depAmt) ?? 0
    if (!depositGoal || amt <= 0) return
    if (amt > depositGoal.saved) {
      toast.show(`ยอดในกระปุกไม่พอ (มีอยู่ ${fmt(depositGoal.saved)})`, { tone: 'error' })
      return
    }
    const prevSaved = depositGoal.saved
    const nextSaved = prevSaved - amt
    let txId: number | undefined
    await db.transaction('rw', db.goals, db.transactions, async () => {
      await db.goals.update(depositGoal.id!, { saved: nextSaved })
      if (selectedWithdrawWallet) {
        txId = (await db.transactions.add({
          userId: uid,
          kind: 'transfer',
          amount: amt,
          walletId: 0,
          toWalletId: selectedWithdrawWallet.id!,
          note: `ถอนจากกระปุก · ${depositGoal.name}`,
          date: Date.now(),
          source: 'manual',
        })) as number
      }
    })
    const goalRef = depositGoal
    setDepositGoal(null)
    setDepAmt('')
    toast.show(
      selectedWithdrawWallet
        ? `ถอน ${fmt(amt)} จาก ${goalRef.name} เข้า ${selectedWithdrawWallet.name} แล้ว`
        : `ถอน ${fmt(amt)} ออกจาก ${goalRef.name} แล้ว`,
      {
        actionLabel: 'เลิกทำ',
        onAction: () => {
          void db.transaction('rw', db.goals, db.transactions, async () => {
            await db.goals.update(goalRef.id!, { saved: prevSaved })
            if (txId != null) await db.transactions.delete(txId)
          })
        },
      },
    )
  }

  async function deposit() {
    const amt = parseBaht(depAmt) ?? 0
    if (!depositGoal || amt <= 0) return
    if (selectedDepositWallet && selectedDepositBalance != null && amt > selectedDepositBalance) {
      toast.show(`ยอดเงินใน ${selectedDepositWallet.name} ไม่พอ (คงเหลือ ${fmt(selectedDepositBalance)})`, { tone: 'error' })
      return
    }
    const prevSaved = depositGoal.saved
    const nextSaved = prevSaved + amt
    let txId: number | undefined
    await db.transaction('rw', db.goals, db.transactions, async () => {
      await db.goals.update(depositGoal.id!, { saved: nextSaved })
      if (selectedDepositWallet) {
        txId = (await db.transactions.add({
          userId: uid,
          kind: 'transfer',
          amount: amt,
          walletId: selectedDepositWallet.id!,
          note: `หยอดกระปุก · ${depositGoal.name}`,
          date: Date.now(),
          source: 'manual',
        })) as number
      }
    })
    const goalRef = depositGoal
    const reached = depositGoal.target > 0 && nextSaved >= depositGoal.target
    triggerCoinBurst(reached ? 'big' : 'normal')
    setDepositGoal(null)
    setDepAmt('')
    toast.show(
      reached
        ? `ถึงเป้า ${goalRef.name} แล้ว เก่งมาก!`
        : selectedDepositWallet
          ? `ย้าย ${fmt(amt)} จาก ${selectedDepositWallet.name} เข้า ${goalRef.name} แล้ว`
          : `หยอด ${fmt(amt)} ลงกระปุกแล้ว`,
      {
        actionLabel: 'เลิกทำ',
        onAction: () => {
          void db.transaction('rw', db.goals, db.transactions, async () => {
            await db.goals.update(goalRef.id!, { saved: prevSaved })
            if (txId != null) await db.transactions.delete(txId)
          })
        },
      },
    )
  }
  async function deleteGoal() {
    if (!depositGoal) return
    const g = depositGoal
    await db.goals.delete(g.id!)
    setDepositGoal(null)
    toast.show(`ลบกระปุก ${g.name} แล้ว`, { actionLabel: 'เลิกทำ', onAction: () => void db.goals.put(g) })
  }

  // ---- ซองงบ ----
  const [budgetEdit, setBudgetEdit] = useState<Partial<BudgetT> | null>(null)
  const [bLimit, setBLimit] = useState('')
  function openBudget(b?: BudgetT) {
    const unused = expenseCats.find((c) => !budgets.some((x) => x.categoryId === c.id))
    setBudgetEdit(b ?? { categoryId: unused?.id ?? expenseCats[0]?.id })
    setBLimit(b ? satangToBahtString(b.limit, 'auto').replace(/,/g, '') : '')
  }
  async function saveBudget() {
    const limit = parseBaht(bLimit) ?? 0
    if (!budgetEdit?.categoryId || limit <= 0) {
      toast.show('ใส่เพดานงบก่อนนะ', { tone: 'error' })
      return
    }
    if (budgetEdit.id) await db.budgets.update(budgetEdit.id, { limit, categoryId: budgetEdit.categoryId })
    else {
      const dup = budgets.find((b) => b.categoryId === budgetEdit.categoryId)
      if (dup) await db.budgets.update(dup.id!, { limit })
      else await db.budgets.add({ userId: uid, categoryId: budgetEdit.categoryId, month, limit })
    }
    setBudgetEdit(null)
    toast.show('บันทึกซองงบแล้ว')
  }
  async function deleteBudget() {
    if (!budgetEdit?.id) return
    await db.budgets.delete(budgetEdit.id)
    setBudgetEdit(null)
    toast.show('ลบซองงบแล้ว')
  }

  // ---- บิล ----
  const today = new Date(now).getDate()
  const dueBills = bills
    .filter((b) => b.lastPaidMonth !== month)
    .map((b) => ({ b, days: b.dueDay - today }))
    .sort((a, z) => a.days - z.days)
  async function payBill(b: Bill) {
    const walletId = b.walletId ?? defaultWalletId(wallets, 'expense')
    if (walletId == null) return
    const txId = (await db.transactions.add({
      userId: uid,
      kind: 'expense',
      amount: b.amount,
      walletId,
      categoryId: b.categoryId,
      note: b.name,
      date: now,
      source: 'manual',
    })) as number
    await db.bills.update(b.id!, { lastPaidMonth: month })
    toast.show(`บันทึกรายจ่าย ${b.name} ${fmt(b.amount)} แล้ว`, {
      actionLabel: 'เลิกทำ',
      onAction: () => {
        void db.transactions.delete(txId)
        void db.bills.update(b.id!, { lastPaidMonth: b.lastPaidMonth })
      },
    })
  }
  const [billSheet, setBillSheet] = useState(false)
  const [billName, setBillName] = useState('')
  const [billAmt, setBillAmt] = useState('')
  const [billDay, setBillDay] = useState('1')
  async function addBill() {
    const amount = parseBaht(billAmt) ?? 0
    const day = Math.min(31, Math.max(1, Number(billDay) || 1))
    if (!billName.trim() || amount <= 0) {
      toast.show('ใส่ชื่อบิลและจำนวนเงินก่อนนะ', { tone: 'error' })
      return
    }
    const billCat = expenseCats.find((c) => c.name === 'บิล/ค่าน้ำไฟ')
    await db.bills.add({ userId: uid, name: billName.trim(), amount, dueDay: day, categoryId: billCat?.id })
    setBillSheet(false)
    setBillName('')
    setBillAmt('')
    toast.show('เพิ่มบิลแล้ว')
  }

  return (
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-head text-[24px] font-bold whitespace-nowrap sm:text-[28px]">กระปุก &amp; งบ</h1>
        <Button variant="primary" className="min-h-[44px] shrink-0 px-3.5 text-[15px] whitespace-nowrap sm:px-4" onClick={() => setGoalSheet(true)}>
          <Plus size={18} aria-hidden /> สร้างเป้าหมาย
        </Button>
      </header>

      <section className="mt-4" aria-label="กระเป๋าเงินของคุณ">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-head text-[19px] font-semibold">กระเป๋าเงินของคุณ</h2>
          <p className="text-xs text-muted sm:text-sm">
            {goals && goals.length > 0 && fundedWallets.length > 0
              ? 'ลากกระเป๋าที่มีเงินไปวางบนกระปุกออมเงินได้เลย'
              : 'แสดงยอดคงเหลือแต่ละกระเป๋า'}
          </p>
        </div>
        {wallets.length === 0 ? (
          <Card className="p-4 text-center text-sm text-muted">
            ยังไม่มีกระเป๋าเงิน{' '}
            <Link to="/wallets" className="font-head font-semibold text-rust underline underline-offset-4">
              ไปเพิ่มกระเป๋าเงิน
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {wallets.map((w) => {
              const st = WALLET_STYLE[w.type]
              const bal = balances.get(w.id!) ?? 0
              const hasMoney = w.type !== 'credit' && bal > 0
              const isDragging = draggingWalletId === w.id
              return (
                <div
                  key={w.id}
                  draggable={hasMoney}
                  onDragStart={(e) => {
                    if (!hasMoney) return
                    e.dataTransfer.setData('text/plain', String(w.id))
                    e.dataTransfer.effectAllowed = 'move'
                    setDraggingWalletId(w.id!)
                  }}
                  onDragEnd={() => {
                    setDraggingWalletId(null)
                    setDropGoalId(null)
                  }}
                  onTouchStart={(e) => hasMoney && onWalletTouchStart(e, w.id!)}
                  onTouchMove={hasMoney ? onWalletTouchMove : undefined}
                  onTouchEnd={hasMoney ? onWalletTouchEnd : undefined}
                  onTouchCancel={hasMoney ? onWalletTouchCancel : undefined}
                  className={`flex items-center gap-2 rounded-[20px] border bg-card p-2.5 transition select-none sm:gap-2.5 sm:p-3 ${
                    hasMoney
                      ? 'cursor-grab touch-none border-line hover:border-squirrel hover:shadow-sm active:cursor-grabbing'
                      : 'border-transparent opacity-65'
                  } ${isDragging ? 'scale-[0.97] opacity-50' : ''}`}
                  title={hasMoney ? `ลาก ${w.name} ไปวางบนกระปุกเพื่อย้ายเงิน` : 'กระเป๋านี้ไม่มีเงินให้ย้ายเข้ากระปุก'}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10" style={{ background: st.bg, color: st.fg }}>
                    <Icon name={st.icon} size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-sm font-medium">{w.name}</span>
                      {hasMoney && <GripVertical size={14} className="shrink-0 text-muted/60" aria-hidden />}
                    </div>
                    <p className={`truncate font-head text-[16px] leading-tight font-bold tabular sm:text-[17px] ${bal < 0 ? 'text-expense' : ''} ${maskCls}`}>{fmt(bal)}</p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] leading-none font-medium whitespace-nowrap ${
                        hasMoney ? 'bg-income-soft text-income' : 'bg-sand text-muted'
                      }`}
                    >
                      {hasMoney ? 'มีเงิน · ลากได้' : w.type === 'credit' ? 'บัตรเครดิต' : 'ไม่มีเงิน'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <h2 className="mt-5 mb-3 font-head text-[19px] font-semibold">กระปุกออมเงิน</h2>
      {goals && goals.length === 0 ? (
        <Card>
          <EmptyState
            title="ยังไม่มีกระปุกเลย"
            text="ตั้งเป้าหมายเล็ก ๆ แล้วหยอดทีละนิด น้องกระรอกช่วยนับให้"
            action={
              <Button onClick={() => setGoalSheet(true)}>
                <PiggyIcon size={20} aria-hidden /> สร้างกระปุกแรก
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {goals?.map((g, i) => (
            <GoalCard
              key={g.id}
              goal={g}
              dark={i % 2 === 0}
              dragging={draggingWalletId != null}
              dragOver={dropGoalId === g.id}
              dragWalletName={draggingWallet?.name}
              onDragOver={(e) => {
                if (draggingWalletId == null) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (dropGoalId !== g.id) setDropGoalId(g.id!)
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDropGoalId((cur) => (cur === g.id ? null : cur))
                }
              }}
              onDrop={(e) => {
                e.preventDefault()
                const wid = Number(e.dataTransfer.getData('text/plain')) || draggingWalletId
                setDraggingWalletId(null)
                setDropGoalId(null)
                if (wid) openDeposit(g, wid)
              }}
              onDeposit={() => openGoalModal(g, 'deposit')}
              onWithdraw={() => openGoalModal(g, 'withdraw')}
              onHistory={() => openGoalModal(g, 'history')}
            />
          ))}
        </div>
      )}

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div>
      <div className="mt-6 mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-head text-[19px] font-semibold whitespace-nowrap sm:text-[20px]">ซองงบประมาณเดือนนี้</h2>
        <span className="shrink-0 text-[14px] whitespace-nowrap text-muted sm:text-[15px]">เหลืออีก {daysLeft} วัน</span>
      </div>
      <Card className="px-4 py-1">
        {usage.length === 0 && <p className="py-5 text-center text-muted">ยังไม่มีซองงบ ลองตั้งงบให้หมวดที่ใช้บ่อยดูนะ</p>}
        {usage.map((u) => (
          <button
            key={u.budget.id}
            type="button"
            onClick={() => openBudget(u.budget)}
            className="block w-full border-b border-line py-3.5 text-left last:border-0"
            aria-label={`ซองงบ ${catName(u.budget.categoryId)} ใช้ไป ${fmt(u.used)} จาก ${fmt(u.budget.limit)}${u.nearFull ? ' ใกล้เต็ม' : ''} แตะเพื่อแก้ไข`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate font-head text-[17px] font-medium">{catName(u.budget.categoryId)}</span>
                {u.nearFull && (
                  <span className="shrink-0 rounded-full bg-expense-soft px-2.5 py-0.5 text-[13px] font-semibold text-expense">{u.ratio >= 1 ? 'เกินงบ' : 'ใกล้เต็ม'}</span>
                )}
              </span>
              <span className="shrink-0 tabular">
                <b className="font-head font-semibold">{fmt(u.used)}</b>
                <span className="text-muted"> / {fmt(u.budget.limit)}</span>
              </span>
            </span>
            <span className="mt-2 block">
              <ProgressBar value={u.ratio} color={u.nearFull ? '#C0392B' : '#4A2511'} />
            </span>
          </button>
        ))}
        <button type="button" onClick={() => openBudget()} className="flex min-h-[48px] w-full items-center justify-center gap-1.5 font-head font-medium text-rust">
          <Plus size={18} aria-hidden /> เพิ่มซองงบ
        </button>
      </Card>
      </div>

      <div>
      <div className="mt-6 mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-head text-[19px] font-semibold whitespace-nowrap sm:text-[20px]">บิลที่ต้องจ่าย</h2>
        <button type="button" onClick={() => setBillSheet(true)} className="min-h-[44px] shrink-0 font-head font-medium whitespace-nowrap text-rust">
          + เพิ่มบิล
        </button>
      </div>
      <div className="flex flex-col gap-3 pb-4">
        {dueBills.length === 0 && (
          <div className="flex items-center gap-3 rounded-[22px] bg-income-soft p-4">
            <Mascot size={48} />
            <p className="text-[15px]">จ่ายบิลเดือนนี้ครบแล้ว เยี่ยมมาก!</p>
          </div>
        )}
        {dueBills.map(({ b, days }) => (
          <div key={b.id} className="flex items-center gap-3 rounded-[22px] bg-squirrel-soft p-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card text-rust">
              <CalendarDays size={22} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-head text-[17px] font-semibold">
                {b.name} {fmt(b.amount)}
              </p>
              <p className="text-[13px] text-muted">
                {days > 0 ? `ครบกำหนดอีก ${days} วัน` : days === 0 ? 'ครบกำหนดวันนี้' : `เลยกำหนดมา ${-days} วัน`} · จ่ายทุกวันที่ {b.dueDay}
              </p>
            </div>
            <button type="button" onClick={() => payBill(b)} className="min-h-[44px] shrink-0 rounded-2xl bg-choco px-4 font-head font-semibold text-white">
              จ่ายแล้ว
            </button>
          </div>
        ))}
      </div>
      </div>
      </div>

      {/* ชีตสร้างกระปุก */}
      <Sheet open={goalSheet} onClose={() => setGoalSheet(false)} title="สร้างกระปุกใหม่">
        <div className="flex flex-col gap-4">
          <Segmented
            label="รูปแบบกระปุก"
            value={gMode}
            onChange={setGMode}
            options={[
              { value: 'normal', label: 'สร้างปกติ' },
              { value: 'target', label: 'แบบกำหนดเป้าหมาย' },
            ]}
          />
          <Field
            label={gMode === 'target' ? 'ชื่อเป้าหมาย' : 'ชื่อกระปุก'}
            placeholder={gMode === 'target' ? 'เช่น ทริปเที่ยวทะเล' : 'เช่น เงินสำรองฉุกเฉิน'}
            value={gName}
            onChange={(e) => setGName(e.target.value)}
          />
          {gMode === 'target' ? (
            <>
              <MoneyInput label="เป้าหมาย (บาท)" value={gTarget} onChange={setGTarget} />
              <Field label="อยากถึงเป้าในกี่วัน" inputMode="numeric" value={gDays} onChange={(e) => setGDays(e.target.value.replace(/\D/g, ''))} />
            </>
          ) : (
            <p className="rounded-2xl bg-sand/70 px-4 py-3 text-sm text-muted">
              ออมเงินได้เรื่อย ๆ โดยไม่กำหนดยอดเป้าหมายหรือวันครบกำหนด
            </p>
          )}
          <div>
            <p className="mb-2 font-head text-[15px] font-medium">ไอคอน</p>
            <div role="radiogroup" aria-label="ไอคอน" className="flex flex-wrap gap-2">
              {GOAL_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  role="radio"
                  aria-checked={gIcon === ic}
                  aria-label={ic}
                  onClick={() => setGIcon(ic)}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${gIcon === ic ? 'bg-choco text-coin' : 'bg-card'}`}
                >
                  <Icon name={ic} size={22} />
                </button>
              ))}
            </div>
          </div>
          <Button variant="dark" onClick={createGoal}>
            สร้างกระปุก
          </Button>
        </div>
      </Sheet>

      {/* ชีตจัดการกระปุก (หยอดเงิน / แคะกระปุก / ประวัติ) */}
      <Sheet open={depositGoal != null} onClose={() => setDepositGoal(null)} title={`กระปุก · ${depositGoal?.name ?? ''}`}>
        {depositGoal && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-2xl bg-sand/70 px-4 py-3">
              <span className="text-sm text-muted">ยอดออมปัจจุบัน</span>
              <span className="font-head text-[20px] font-bold tabular">
                {fmt(depositGoal.saved)}
                {depositGoal.target > 0 && <span className="text-sm font-normal text-muted"> / {fmt(depositGoal.target)}</span>}
              </span>
            </div>

            <Segmented
              label="จัดการกระปุก"
              value={goalTab}
              onChange={(t) => {
                setGoalTab(t)
                setDepAmt('')
              }}
              options={[
                { value: 'deposit', label: 'หยอดเงิน' },
                { value: 'withdraw', label: 'แคะกระปุก' },
                { value: 'history', label: 'ประวัติ' },
              ]}
            />

            {goalTab === 'deposit' && (
              <>
                <SelectField
                  label="ย้ายเงินจากกระเป๋า"
                  value={depositWalletId}
                  onChange={(v) => setDepositWalletId(v === '' ? '' : Number(v))}
                >
                  {fundedWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} (คงเหลือ {fmt(balances.get(w.id!) ?? 0)})
                    </option>
                  ))}
                  <option value="">ไม่ตัดจากกระเป๋า (บันทึกยอดออมอย่างเดียว)</option>
                </SelectField>
                {selectedDepositWallet && selectedDepositBalance != null && (
                  <p className="-mt-2 text-xs text-muted">
                    ยอดคงเหลือใน {selectedDepositWallet.name}: <b className="font-head text-choco">{fmt(selectedDepositBalance)}</b> (ไม่นับเป็นรายจ่าย)
                  </p>
                )}
                <MoneyInput label="จำนวนเงิน" value={depAmt} onChange={setDepAmt} autoFocus />
                <div className="flex gap-2">
                  {[20, 50, 100, 500].map((v) => (
                    <button key={v} type="button" onClick={() => setDepAmt(String(v))} className="min-h-[44px] flex-1 rounded-2xl bg-sand font-head font-medium">
                      ฿{v}
                    </button>
                  ))}
                  {selectedDepositBalance != null && selectedDepositBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setDepAmt(satangToBahtString(selectedDepositBalance, 'auto').replace(/,/g, ''))}
                      className="min-h-[44px] rounded-2xl bg-coin-soft px-3 font-head text-sm font-semibold text-choco"
                    >
                      ทั้งหมด
                    </button>
                  )}
                </div>
                <Button variant="dark" onClick={deposit} disabled={(parseBaht(depAmt) ?? 0) <= 0}>
                  {selectedDepositWallet ? `ย้ายเงินจาก ${selectedDepositWallet.name} เข้ากระปุก` : 'หยอดลงกระปุก'}
                </Button>
              </>
            )}

            {goalTab === 'withdraw' && (
              <>
                {depositGoal.saved <= 0 ? (
                  <p className="rounded-2xl bg-card p-5 text-center text-sm text-muted">ยังไม่มีเงินในกระปุกนี้ให้ถอน</p>
                ) : (
                  <>
                    <SelectField
                      label="ย้ายเงินกลับเข้ากระเป๋า"
                      value={withdrawWalletId}
                      onChange={(v) => setWithdrawWalletId(v === '' ? '' : Number(v))}
                    >
                      {nonCreditWallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} (คงเหลือ {fmt(balances.get(w.id!) ?? 0)})
                        </option>
                      ))}
                      <option value="">ไม่โอนเข้ากระเป๋า (ลดยอดออมอย่างเดียว)</option>
                    </SelectField>
                    <MoneyInput label="จำนวนเงินที่ถอน" value={depAmt} onChange={setDepAmt} autoFocus />
                    <div className="flex gap-2">
                      {[100, 500, 1000].map((v) => (
                        <button key={v} type="button" onClick={() => setDepAmt(String(v))} className="min-h-[44px] flex-1 rounded-2xl bg-sand font-head font-medium">
                          ฿{v}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setDepAmt(satangToBahtString(depositGoal.saved, 'auto').replace(/,/g, ''))}
                        className="min-h-[44px] rounded-2xl bg-coin-soft px-3 font-head text-sm font-semibold text-choco"
                      >
                        ถอนหมด
                      </button>
                    </div>
                    <Button variant="primary" onClick={withdraw} disabled={(parseBaht(depAmt) ?? 0) <= 0}>
                      {selectedWithdrawWallet ? `ถอนเข้า ${selectedWithdrawWallet.name}` : 'ถอนออกจากกระปุก'}
                    </Button>
                  </>
                )}
              </>
            )}

            {goalTab === 'history' && (
              <div className="max-h-[40dvh] overflow-y-auto rounded-2xl border border-line/70 bg-card px-3.5 py-1">
                {goalHistory.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">ยังไม่มีประวัติการโอนเข้า-ออกของกระปุกนี้</p>
                ) : (
                  goalHistory.map((h) => {
                    const isWithdraw = h.note.startsWith('ถอนจากกระปุก')
                    const wName = isWithdraw
                      ? (h.toWalletId ? walletMap.get(h.toWalletId)?.name : undefined)
                      : walletMap.get(h.walletId)?.name
                    return (
                      <div key={h.id} className="flex items-center justify-between gap-2 border-b border-line/60 py-3 last:border-0">
                        <div className="min-w-0">
                          <p className="truncate font-head text-[15px] font-medium">
                            {isWithdraw ? 'ถอนออก' : 'หยอดเข้า'}
                            {wName ? ` · ${wName}` : ''}
                          </p>
                          <p className="text-xs text-muted">{thaiDate(h.date)}</p>
                        </div>
                        <span className={`shrink-0 font-head text-[16px] font-semibold tabular ${isWithdraw ? 'text-rust' : 'text-income'}`}>
                          {isWithdraw ? '−' : '+'}{fmt(h.amount)}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            <button type="button" onClick={deleteGoal} className="min-h-[44px] text-sm text-expense hover:underline">
              ลบกระปุกนี้
            </button>
          </div>
        )}
      </Sheet>

      {/* ชีตซองงบ */}
      <Sheet open={budgetEdit != null} onClose={() => setBudgetEdit(null)} title={budgetEdit?.id ? 'แก้ไขซองงบ' : 'เพิ่มซองงบ'}>
        <div className="flex flex-col gap-4">
          <SelectField label="หมวด" value={budgetEdit?.categoryId ?? ''} onChange={(v) => setBudgetEdit((b) => ({ ...b, categoryId: Number(v) }))}>
            {expenseCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <MoneyInput label="เพดานต่อเดือน" value={bLimit} onChange={setBLimit} />
          <Button variant="dark" onClick={saveBudget}>
            บันทึก
          </Button>
          {budgetEdit?.id && (
            <button type="button" onClick={deleteBudget} className="min-h-[44px] text-expense">
              ลบซองงบนี้
            </button>
          )}
        </div>
      </Sheet>

      {/* ชีตเพิ่มบิล */}
      <Sheet open={billSheet} onClose={() => setBillSheet(false)} title="เพิ่มบิลรายเดือน">
        <div className="flex flex-col gap-4">
          <Field label="ชื่อบิล" placeholder="เช่น ค่าเน็ตมือถือ" value={billName} onChange={(e) => setBillName(e.target.value)} />
          <MoneyInput label="จำนวนเงิน" value={billAmt} onChange={setBillAmt} />
          <Field label="จ่ายทุกวันที่" inputMode="numeric" value={billDay} onChange={(e) => setBillDay(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          <p className="text-sm text-muted">ครั้งถัดไป: {new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }).format(dateInMonth(Number(billDay) >= today ? month : addMonths(month, 1), Number(billDay) || 1))}</p>
          <Button variant="dark" onClick={addBill}>
            เพิ่มบิล
          </Button>
        </div>
      </Sheet>

      {/* การ์ดลอยตามนิ้วขณะลากบนมือถือ */}
      {touchPos && draggingWallet && (
        <div
          aria-hidden
          style={{ left: touchPos.x, top: touchPos.y }}
          className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 rotate-2 items-center gap-2 rounded-2xl border-2 border-squirrel bg-card px-3.5 py-2 shadow-[0_16px_36px_rgba(74,37,17,0.25)]"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl"
            style={{ background: WALLET_STYLE[draggingWallet.type].bg, color: WALLET_STYLE[draggingWallet.type].fg }}
          >
            <Icon name={WALLET_STYLE[draggingWallet.type].icon} size={17} />
          </span>
          <span>
            <span className="block text-xs font-medium text-muted">{draggingWallet.name}</span>
            <span className="block font-head text-sm leading-tight font-bold tabular">{fmt(balances.get(draggingWallet.id!) ?? 0)}</span>
          </span>
        </div>
      )}
    </Page>
  )
}
