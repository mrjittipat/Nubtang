import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { TriangleAlert, CircleCheck } from 'lucide-react'
import { db } from '../db/db'
import { useUserId } from '../auth/AuthContext'
import { useTransactions, useWallets } from '../db/hooks'
import { monthTotals } from '../db/calc'
import { nextPeriod, periodsDue, quoteInstallment, remainingOwed } from '../db/installmentCalc'
import { runAutoCharges } from '../db/repo'
import { addMonths, monthKey, monthLabelShort, thaiDayMonth } from '../lib/date'
import { fmt, parseBaht } from '../lib/money'
import { MoneyInput } from '../components/MoneyInput'
import { Button, Card, EmptyState, Field, Segmented, SelectField, Sheet, TopBar } from '../components/ui'
import { useToast } from '../components/Toast'
import type { Installment } from '../db/types'
import { Page } from '../components/AppShell'

const MONTH_CHOICES = [3, 4, 6, 10, 12]

export default function Installments() {
  const uid = useUserId()
  const toast = useToast()
  const wallets = useWallets()
  const txs = useTransactions()
  const list = useLiveQuery(() => db.installments.where('userId').equals(uid).toArray(), [uid])
  const now = Date.now()
  const month = monthKey(now)

  // รายรับต่อเดือน: ใช้ค่ามากสุดของเดือนนี้กับเดือนก่อน (ต้นเดือนรายรับอาจยังไม่เข้า)
  const income = Math.max(monthTotals(txs, month).income, monthTotals(txs, addMonths(month, -1)).income)
  const active = (list ?? []).filter((i) => periodsDue(i, now) < i.months)
  const perMonthNow = active.reduce((a, i) => a + i.perMonth, 0)
  const owed = active.reduce((a, i) => a + remainingOwed(i, now), 0)
  const pctNow = income > 0 ? Math.round((perMonthNow / income) * 100) : null
  const chargeDays = [...new Set(active.map((i) => i.chargeDay))]

  // ---- ตัวคำนวณ ----
  const [price, setPrice] = useState('12000')
  const [months, setMonths] = useState(10)
  const [mode, setMode] = useState<'zero' | 'interest'>('zero')
  const [rate, setRate] = useState('0.8')
  const [name, setName] = useState('')
  const creditWallet = wallets.find((w) => w.type === 'credit')
  const [walletId, setWalletId] = useState<number | undefined>()
  const [chargeDay, setChargeDay] = useState('10')
  const wid = walletId ?? creditWallet?.id ?? wallets[0]?.id

  const priceSatang = parseBaht(price) ?? 0
  const ratePct = mode === 'zero' ? 0 : Math.max(0, Number(rate) || 0)
  const q = useMemo(() => quoteInstallment(priceSatang, months, ratePct), [priceSatang, months, ratePct])
  const day = Math.min(31, Math.max(1, Number(chargeDay) || 10))
  const startMonth = new Date(now).getDate() >= day ? addMonths(month, 1) : month
  const endMonth = addMonths(startMonth, months - 1)
  const totalAfter = perMonthNow + q.perMonth
  const pctAfter = income > 0 ? Math.round((totalAfter / income) * 100) : null
  const tooMuch = pctAfter != null && pctAfter > 30

  async function addInstallment() {
    if (priceSatang <= 0) {
      toast.show('ใส่ราคาสินค้าก่อนนะ', { tone: 'error' })
      return
    }
    if (wid == null) {
      toast.show('ยังไม่มีกระเป๋า เพิ่มบัตรเครดิตที่หน้า "ฉัน" ก่อนนะ', { tone: 'error' })
      return
    }
    await db.installments.add({
      userId: uid,
      name: name.trim() || 'สินค้าผ่อน',
      price: priceSatang,
      months,
      monthlyRate: ratePct,
      perMonth: q.perMonth,
      walletId: wid,
      startMonth,
      chargeDay: day,
    })
    await runAutoCharges(uid)
    setName('')
    toast.show(`เพิ่มรายการผ่อนแล้ว งวดแรก ${monthLabelShort(startMonth)}`)
  }

  const [del, setDel] = useState<Installment | null>(null)
  async function deleteInst() {
    if (!del) return
    await db.installments.delete(del.id!)
    setDel(null)
    toast.show('ลบรายการผ่อนแล้ว (รายจ่ายงวดที่ตัดไปแล้วยังอยู่)')
  }

  return (
    <div className="pb-[calc(24px+env(safe-area-inset-bottom))]">
      <div className="lg:hidden">
        <TopBar title="ผ่อนสินค้า" />
      </div>
      <Page className="lg:pt-6">
        <h1 className="mb-4 hidden font-head text-[28px] font-bold lg:block">ผ่อนสินค้า</h1>
        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 xl:gap-8">
        <div>
        <section className="hero-choco rounded-[28px] p-5 text-white sm:p-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 rounded-2xl border border-white/10 bg-white/10 p-3.5 backdrop-blur-sm">
              <p className="text-xs text-white/75 sm:text-sm">ผ่อนต่อเดือนตอนนี้</p>
              <p className="mt-0.5 truncate font-head text-[22px] font-bold tabular sm:text-[26px]">{fmt(perMonthNow)}</p>
            </div>
            <div className="min-w-0 rounded-2xl border border-white/10 bg-white/10 p-3.5 backdrop-blur-sm">
              <p className="text-xs text-white/75 sm:text-sm">ยังต้องผ่อนอีก</p>
              <p className="mt-0.5 truncate font-head text-[22px] font-bold tabular sm:text-[26px]">{fmt(owed)}</p>
            </div>
          </div>
          <p className="mt-3 text-[13px] text-white/80 sm:text-[14px]">
            {pctNow != null ? `คิดเป็น ${pctNow}% ของรายรับต่อเดือน` : 'ยังไม่มีรายรับเดือนนี้'}
            {chargeDays.length > 0 && ` · ตัดผ่านกระเป๋าอัตโนมัติทุกวันที่ ${chargeDays.join(', ')}`}
          </p>
        </section>

        <h2 className="mt-5 mb-3 font-head text-[19px] font-semibold">กำลังผ่อนอยู่</h2>
        {list && list.length === 0 && (
          <Card>
            <EmptyState title="ไม่มีรายการผ่อน" text="ลองใช้ตัวคำนวณด้านล่างก่อนตัดสินใจผ่อนนะ" />
          </Card>
        )}
        <div className="flex flex-col gap-3">
          {(list ?? []).map((i) => {
            const paid = periodsDue(i, now)
            const next = nextPeriod(i, now)
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => setDel(i)}
                className="rounded-[24px] border border-line/75 bg-card p-4 text-left shadow-[0_4px_20px_rgba(74,37,17,0.05)] transition hover:-translate-y-0.5 hover:border-squirrel/60"
                aria-label={`${i.name} จ่ายแล้ว ${paid} จาก ${i.months} งวด แตะเพื่อจัดการ`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-head text-[18px] font-semibold">{i.name}</span>
                  <span className="shrink-0 font-head font-semibold tabular">
                    {fmt(i.perMonth)}
                    <span className="text-sm font-normal text-muted">/เดือน</span>
                  </span>
                </span>
                <span className="mt-3 flex gap-1" aria-hidden>
                  {Array.from({ length: i.months }, (_, k) => (
                    <span key={k} className={`h-2.5 flex-1 rounded-full ${k < paid ? 'bg-income' : 'bg-sand'}`} />
                  ))}
                </span>
                <span className="mt-2 flex justify-between gap-2 text-[14px] text-muted">
                  <span>
                    จ่ายแล้ว {paid}/{i.months} งวด · {i.monthlyRate}%
                  </span>
                  <span>{next ? `งวดถัดไป ${thaiDayMonth(next)}` : 'ผ่อนครบแล้ว'}</span>
                </span>
              </button>
            )
          })}
        </div>

        </div>
        <Card className="mt-5 p-4 md:p-6 lg:mt-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-head text-[19px] font-semibold whitespace-nowrap sm:text-[20px]">คำนวณก่อนผ่อน</h2>
            <span className="shrink-0 text-sm whitespace-nowrap text-muted sm:text-base">
              ราคา <b className="font-head text-choco">{fmt(priceSatang)}</b>
            </span>
          </div>
          <div className="mt-3 flex flex-col gap-4">
            <MoneyInput label="ราคาสินค้า" value={price} onChange={setPrice} />
            <div role="radiogroup" aria-label="จำนวนเดือน" className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {MONTH_CHOICES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={months === m}
                  onClick={() => setMonths(m)}
                  className={`min-h-[48px] rounded-2xl border font-head text-[14px] whitespace-nowrap sm:text-[16px] ${months === m ? 'border-choco bg-choco font-semibold text-white' : 'border-line bg-card'}`}
                >
                  {m} ด.
                </button>
              ))}
            </div>
            <Segmented
              label="ดอกเบี้ย"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'zero', label: <span className="text-[14px] whitespace-nowrap sm:text-[15px]">ผ่อน 0%</span> },
                { value: 'interest', label: <span className="text-[13px] whitespace-nowrap sm:text-[15px]">ดอกเบี้ย {rate || 0}%/เดือน</span> },
              ]}
            />
            {mode === 'interest' && (
              <Field label="ดอกเบี้ยคงที่ (% ต่อเดือน)" inputMode="decimal" value={rate} onChange={(e) => /^\d{0,2}(\.\d{0,2})?$/.test(e.target.value) && setRate(e.target.value)} />
            )}
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[15px] text-muted">ต้องจ่ายเดือนละ</p>
                <p className="font-head text-[34px] leading-tight font-bold tabular">{fmt(q.perMonth)}</p>
              </div>
              <div className="text-left text-[14px] text-muted sm:text-right">
                <p>
                  {months} งวด · {monthLabelShort(startMonth)} – {monthLabelShort(endMonth)}
                </p>
                <p>
                  รวมจ่าย {fmt(q.total)} · ดอกเบี้ย {fmt(q.interest)}
                </p>
              </div>
            </div>
            {pctAfter != null && (
              <div role="status" className={`flex gap-2 rounded-2xl p-4 text-[15px] font-medium ${tooMuch ? 'bg-expense-soft text-expense' : 'bg-income-soft text-income'}`}>
                {tooMuch ? <TriangleAlert size={20} className="mt-0.5 shrink-0" aria-hidden /> : <CircleCheck size={20} className="mt-0.5 shrink-0" aria-hidden />}
                <span>
                  {tooMuch ? 'ระวัง' : 'ไหว'}: ยอดผ่อนรวมจะเป็น {fmt(totalAfter)}/เดือน = {pctAfter}% ของรายรับ
                  {tooMuch && ' เกิน 30% แล้ว ลองผ่อนนานขึ้นหรือเก็บเงินซื้อสดดีไหม'}
                </span>
              </div>
            )}
            <Field label="ชื่อสินค้า" placeholder="เช่น แท็บเล็ต" value={name} onChange={(e) => setName(e.target.value)} />
            <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
              <SelectField label="ตัดจากกระเป๋า" value={wid ?? ''} onChange={(v) => setWalletId(Number(v))}>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </SelectField>
              <Field label="ตัดทุกวันที่" inputMode="numeric" value={chargeDay} onChange={(e) => setChargeDay(e.target.value.replace(/\D/g, '').slice(0, 2))} />
            </div>
            <Button variant="dark" onClick={addInstallment}>
              เพิ่มเป็นรายการผ่อน
            </Button>
          </div>
        </Card>
        </div>
      </Page>

      <Sheet open={del != null} onClose={() => setDel(null)} title={del?.name ?? ''}>
        {del && (
          <>
            <p className="text-[15px] text-muted">
              ราคา {fmt(del.price)} · {del.months} งวด งวดละ {fmt(del.perMonth)} · เริ่ม {monthLabelShort(del.startMonth)} ตัดทุกวันที่ {del.chargeDay}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setDel(null)}>
                ปิด
              </Button>
              <Button variant="danger" onClick={deleteInst}>
                ลบรายการผ่อน
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
