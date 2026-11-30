import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, Plus, PiggyBank as PiggyIcon } from 'lucide-react'
import { db } from '../db/db'
import { useUserId } from '../auth/AuthContext'
import { useCategories, useTransactions, useWallets } from '../db/hooks'
import { budgetUsage, goalPlan } from '../db/calc'
import { defaultWalletId } from '../db/useTxActions'
import { addMonths, daysInMonth, monthKey, startOfDay, dateInMonth } from '../lib/date'
import { fmt, parseBaht, satangToBahtString } from '../lib/money'
import { GOAL_ICONS, Icon } from '../components/Icon'
import { MoneyInput } from '../components/MoneyInput'
import { Button, Card, EmptyState, Field, Mascot, ProgressBar, SelectField, Sheet } from '../components/ui'
import { useToast } from '../components/Toast'
import type { Bill, Budget as BudgetT, Goal } from '../db/types'
import { Page } from '../components/AppShell'

const DAY = 86400000

function GoalCard({ goal, dark, onDeposit }: { goal: Goal; dark: boolean; onDeposit: () => void }) {
  const today = startOfDay(Date.now())
  const daysLeft = goal.deadline ? Math.max(0, Math.ceil((goal.deadline - today) / DAY)) : 0
  const plan = goalPlan(goal.target, goal.saved, daysLeft)
  const done = goal.saved >= goal.target
  return (
    <div className={`flex flex-col rounded-[24px] p-4 ${dark ? 'bg-choco text-white' : 'bg-card text-choco'}`}>
      <span className={`flex h-11 w-11 items-center justify-center rounded-2xl text-choco ${dark ? 'bg-coin' : 'bg-coin-soft'}`}>
        <Icon name={goal.icon} size={22} />
      </span>
      <p className="mt-3 truncate font-head text-[17px] font-semibold">{goal.name}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1 font-head tabular">
        <span className="text-[19px] font-bold sm:text-[22px]">{fmt(goal.saved)}</span>
        <span className={`text-xs whitespace-nowrap sm:text-sm ${dark ? 'text-white/75' : 'text-muted'}`}>/ {fmt(goal.target)}</span>
      </p>
      <div className="mt-2">
        <ProgressBar
          value={goal.target ? goal.saved / goal.target : 0}
          color={dark ? '#F5C518' : '#2F7A4A'}
          track={dark ? 'rgba(255,255,255,0.18)' : '#F6E6CF'}
          label={`ความคืบหน้า ${goal.name}`}
        />
      </div>
      <p className={`mt-2 flex-1 text-[13px] leading-snug ${dark ? 'text-white/80' : 'text-muted'}`}>
        {done ? 'ถึงเป้าแล้ว เก่งมาก!' : daysLeft > 0 ? `ออมวันละ ${fmt(plan.perDay)} ถึงเป้าใน ${daysLeft} วัน` : `ขาดอีก ${fmt(goal.target - goal.saved)}`}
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
  const txs = useTransactions()
  const cats = useCategories()
  const wallets = useWallets()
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
  const daysLeft = daysInMonth(month) - new Date(now).getDate() + 1

  // ---- กระปุก ----
  const [goalSheet, setGoalSheet] = useState(false)
  const [gName, setGName] = useState('')
  const [gTarget, setGTarget] = useState('')
  const [gDays, setGDays] = useState('90')
  const [gIcon, setGIcon] = useState(GOAL_ICONS[0])
  async function createGoal() {
    const target = parseBaht(gTarget) ?? 0
    if (!gName.trim() || target <= 0) {
      toast.show('ใส่ชื่อและเป้าหมายให้ครบก่อนนะ', { tone: 'error' })
      return
    }
    const days = Math.max(1, Number(gDays) || 90)
    await db.goals.add({ userId: uid, name: gName.trim(), target, saved: 0, icon: gIcon, deadline: startOfDay(now) + days * DAY })
    setGoalSheet(false)
    setGName('')
    setGTarget('')
    toast.show('สร้างกระปุกใหม่แล้ว')
  }

  const [depositGoal, setDepositGoal] = useState<Goal | null>(null)
  const [depAmt, setDepAmt] = useState('')
  async function deposit() {
    const amt = parseBaht(depAmt) ?? 0
    if (!depositGoal || amt <= 0) return
    await db.goals.update(depositGoal.id!, { saved: depositGoal.saved + amt })
    const reached = depositGoal.saved + amt >= depositGoal.target
    setDepositGoal(null)
    setDepAmt('')
    toast.show(reached ? `ถึงเป้า ${depositGoal.name} แล้ว เก่งมาก!` : `หยอด ${fmt(amt)} ลงกระปุกแล้ว`)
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
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-8">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-head text-[24px] font-bold whitespace-nowrap sm:text-[30px]">กระปุก &amp; งบ</h1>
        <Button variant="outline" className="min-h-[44px] shrink-0 border-0 px-3 text-[15px] whitespace-nowrap sm:min-h-[48px] sm:px-4 sm:text-[16px]" onClick={() => setGoalSheet(true)}>
          <Plus size={18} aria-hidden /> สร้างเป้าหมาย
        </Button>
      </header>

      <h2 className="mt-5 mb-3 font-head text-[20px] font-semibold">กระปุกออมเงิน</h2>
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
              onDeposit={() => {
                setDepositGoal(g)
                setDepAmt('')
              }}
            />
          ))}
        </div>
      )}

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div>
      <div className="mt-6 mb-3 flex items-baseline justify-between">
        <h2 className="font-head text-[20px] font-semibold">ซองงบประมาณเดือนนี้</h2>
        <span className="text-[15px] text-muted">เหลืออีก {daysLeft} วัน</span>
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
      <div className="mt-6 mb-3 flex items-baseline justify-between">
        <h2 className="font-head text-[20px] font-semibold">บิลที่ต้องจ่าย</h2>
        <button type="button" onClick={() => setBillSheet(true)} className="min-h-[44px] font-head font-medium text-rust">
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
      <Sheet open={goalSheet} onClose={() => setGoalSheet(false)} title="สร้างเป้าหมายใหม่">
        <div className="flex flex-col gap-4">
          <Field label="ชื่อเป้าหมาย" placeholder="เช่น ทริปเที่ยวทะเล" value={gName} onChange={(e) => setGName(e.target.value)} />
          <MoneyInput label="เป้าหมาย (บาท)" value={gTarget} onChange={setGTarget} />
          <Field label="อยากถึงเป้าในกี่วัน" inputMode="numeric" value={gDays} onChange={(e) => setGDays(e.target.value.replace(/\D/g, ''))} />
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

      {/* ชีตหยอดเงิน */}
      <Sheet open={depositGoal != null} onClose={() => setDepositGoal(null)} title={`หยอดเงิน · ${depositGoal?.name ?? ''}`}>
        <div className="flex flex-col gap-4">
          <MoneyInput label="จำนวนเงิน" value={depAmt} onChange={setDepAmt} autoFocus />
          <div className="flex gap-2">
            {[20, 50, 100, 500].map((v) => (
              <button key={v} type="button" onClick={() => setDepAmt(String(v))} className="min-h-[44px] flex-1 rounded-2xl bg-sand font-head font-medium">
                ฿{v}
              </button>
            ))}
          </div>
          <Button variant="dark" onClick={deposit} disabled={(parseBaht(depAmt) ?? 0) <= 0}>
            หยอดลงกระปุก
          </Button>
          <button type="button" onClick={deleteGoal} className="min-h-[44px] text-expense">
            ลบกระปุกนี้
          </button>
        </div>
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
    </Page>
  )
}
