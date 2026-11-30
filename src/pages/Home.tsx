import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Bell, ChevronRight, Mic, ScanLine } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth, useUserId } from '../auth/AuthContext'
import { db } from '../db/db'
import { useCategories, useCategoryMap, useTransactionsRaw, useWalletMap, useWallets } from '../db/hooks'
import { dailyBudget, monthTotals } from '../db/calc'
import { defaultWalletId, useTxActions } from '../db/useTxActions'
import { dayKey, greeting, monthKey, relativeDayLabel, startOfDay, thaiMonth } from '../lib/date'
import { fmt, satangToBahtString } from '../lib/money'
import { parseQuickEntry } from '../lib/quickEntry'
import { useToast } from '../components/Toast'
import { EmptyState, IconButton, Mascot, ProgressBar } from '../components/ui'
import { TxRow } from '../components/TxRow'
import { Page } from '../components/AppShell'

// Web Speech API (ยังไม่อยู่ใน lib.dom ของ TypeScript ทุกเวอร์ชัน)
type SpeechRec = {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
function getSpeech(): (new () => SpeechRec) | null {
  const w = window as unknown as Record<string, unknown>
  return ((w.SpeechRecognition ?? w.webkitSpeechRecognition) as new () => SpeechRec) ?? null
}

function BigAmount({ satang }: { satang: number }) {
  const s = satangToBahtString(Math.abs(satang), 'always')
  const [whole, frac] = s.split('.')
  return (
    <p className="font-head text-[clamp(30px,9vw,44px)] leading-tight font-bold tabular lg:text-[clamp(32px,3.2vw,44px)]">
      {satang < 0 ? '−' : ''}฿{whole}
      <span className="text-[0.6em] opacity-80">.{frac}</span>
    </p>
  )
}

export default function Home() {
  const { user } = useAuth()
  const uid = useUserId()
  const toast = useToast()
  const txsRaw = useTransactionsRaw()
  const txs = useMemo(() => txsRaw ?? [], [txsRaw])
  const wallets = useWallets()
  const walletMap = useWalletMap()
  const cats = useCategories()
  const catMap = useCategoryMap()
  const { remove, edit } = useTxActions()
  const now = Date.now()
  const month = monthKey(now)
  const budgets = useLiveQuery(() => db.budgets.where('[userId+month]').equals([uid, month]).toArray(), [uid, month]) ?? []
  const bills = useLiveQuery(() => db.bills.where('userId').equals(uid).toArray(), [uid]) ?? []

  const totals = monthTotals(txs, month)

  // งบรายวัน: ใช้เฉพาะหมวดที่ตั้งงบไว้
  const daily = useMemo(() => {
    if (!budgets.length) return null
    const budgetCats = new Set(budgets.map((b) => b.categoryId))
    const today = startOfDay(now)
    let before = 0
    let todaySpent = 0
    for (const t of txs) {
      if (t.kind !== 'expense' || monthKey(t.date) !== month || !budgetCats.has(t.categoryId ?? -1)) continue
      if (t.date >= today) todaySpent += t.amount
      else before += t.amount
    }
    const monthBudget = budgets.reduce((a, b) => a + b.limit, 0)
    return dailyBudget({ monthBudget, spentBeforeToday: before, spentToday: todaySpent, month, today: now })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [budgets, txs, month])

  const billDueSoon = bills.some((b) => {
    if (b.lastPaidMonth === month) return false
    const d = b.dueDay - new Date(now).getDate()
    return d >= 0 && d <= 3
  })

  // จดด่วน
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const recRef = useRef<SpeechRec | null>(null)
  const Speech = useMemo(getSpeech, [])
  useEffect(() => () => recRef.current?.stop(), [])

  async function saveQuick(input: string) {
    const q = parseQuickEntry(input)
    if (!q) {
      toast.show('ใส่จำนวนเงินด้วยนะ เช่น "ข้าวมันไก่ 50"', { tone: 'error' })
      return
    }
    const walletId = defaultWalletId(wallets, q.kind)
    if (walletId == null) {
      toast.show('ยังไม่มีกระเป๋าเงิน เพิ่มที่หน้า "ฉัน" ก่อนนะ', { tone: 'error' })
      return
    }
    const cat = cats.find((c) => c.kind === q.kind && c.name === q.category) ?? cats.find((c) => c.kind === q.kind)
    const id = (await db.transactions.add({
      userId: uid,
      kind: q.kind,
      amount: q.amount,
      walletId,
      categoryId: cat?.id,
      note: q.name,
      date: q.date,
      source: 'quick',
    })) as number
    setText('')
    toast.show(`บันทึกแล้ว · ${q.name} ${fmt(q.amount)}`, {
      actionLabel: 'เลิกทำ',
      onAction: () => void db.transactions.delete(id),
    })
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (text.trim()) void saveQuick(text)
  }

  function toggleMic() {
    if (!Speech) return
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new Speech()
    rec.lang = 'th-TH'
    rec.interimResults = false
    rec.onresult = (e) => {
      const said = e.results[0]?.[0]?.transcript ?? ''
      setText(said)
      if (parseQuickEntry(said)) void saveQuick(said)
    }
    rec.onerror = () => toast.show('ฟังไม่ชัด ลองพูดใหม่อีกครั้งนะ', { tone: 'error' })
    rec.onend = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  // รายการล่าสุดจัดกลุ่มตามวัน
  const [showAll, setShowAll] = useState(false)
  const groups = useMemo(() => {
    const list = txs.slice(0, showAll ? 200 : 12)
    const g: { key: string; label: string; items: typeof list }[] = []
    for (const t of list) {
      const k = dayKey(t.date)
      let grp = g[g.length - 1]
      if (!grp || grp.key !== k) {
        grp = { key: k, label: relativeDayLabel(t.date), items: [] }
        g.push(grp)
      }
      grp.items.push(t)
    }
    return g
  }, [txs, showAll])

  return (
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <div className="lg:grid lg:grid-cols-[minmax(340px,5fr)_minmax(0,6fr)] lg:items-start lg:gap-6 xl:gap-8">
      <div className="lg:sticky lg:top-6">
      <header className="flex items-center gap-3">
        <Mascot size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-muted">{greeting()}</p>
          <p className="truncate font-head text-[24px] leading-tight font-bold text-brand">{user?.nickname ?? 'Nubtung'}</p>
        </div>
        <IconButton
          label={billDueSoon ? 'การแจ้งเตือน: มีบิลใกล้ครบกำหนด' : 'การแจ้งเตือน'}
          className="relative"
          onClick={() => toast.show(billDueSoon ? 'มีบิลใกล้ครบกำหนด ดูได้ที่หน้ากระปุก' : 'ยังไม่มีการแจ้งเตือนใหม่')}
        >
          <Bell size={22} aria-hidden />
          {billDueSoon && <span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-expense" />}
        </IconButton>
      </header>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-1">
      <section className="rounded-[26px] bg-choco p-4 text-white sm:p-5" aria-label="ภาพรวมเดือนนี้">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[15px] text-white/80">คงเหลือเดือน {thaiMonth(now)}</p>
          <Link to="/wallets" className="inline-flex min-h-[36px] shrink-0 items-center gap-0.5 rounded-full bg-white/12 px-3 text-sm whitespace-nowrap">
            ทุกกระเป๋า <ChevronRight size={16} aria-hidden />
          </Link>
        </div>
        <BigAmount satang={totals.net} />
        <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3 lg:gap-2 xl:gap-3">
          <div className="flex items-center gap-2 rounded-2xl bg-white/8 p-2.5 sm:gap-3 sm:p-3 lg:gap-2 lg:p-2.5 xl:gap-3 xl:p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-income sm:h-10 sm:w-10 lg:h-8 lg:w-8 xl:h-10 xl:w-10">
              <ArrowUp size={18} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-white/75 sm:text-sm">รายรับ</span>
              <span className="block truncate font-head text-[15px] font-semibold tabular sm:text-[17px] lg:text-[15px] xl:text-[17px]">{fmt(totals.income)}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-white/8 p-2.5 sm:gap-3 sm:p-3 lg:gap-2 lg:p-2.5 xl:gap-3 xl:p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-squirrel text-choco sm:h-10 sm:w-10 lg:h-8 lg:w-8 xl:h-10 xl:w-10">
              <ArrowDown size={18} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-white/75 sm:text-sm">รายจ่าย</span>
              <span className="block truncate font-head text-[15px] font-semibold tabular sm:text-[17px] lg:text-[15px] xl:text-[17px]">{fmt(totals.expense)}</span>
            </span>
          </div>
        </div>
      </section>

      {daily ? (
        <section className="flex flex-col justify-center rounded-[24px] bg-coin p-5 text-choco" aria-label="งบวันนี้">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-head font-semibold">{daily.leftToday >= 0 ? 'วันนี้ใช้ได้อีก' : 'วันนี้ใช้เกินงบ'}</p>
            <p className="text-sm">จากงบวันละ {fmt(daily.perDay)}</p>
          </div>
          <p className="mt-1 font-head text-[34px] leading-tight font-bold tabular">{fmt(Math.abs(daily.leftToday))}</p>
          <div className="mt-2">
            <ProgressBar
              value={daily.perDay > 0 ? Math.max(0, daily.leftToday) / daily.perDay : 0}
              color="#4A2511"
              track="rgba(74,37,17,0.15)"
              height={10}
              label="งบที่เหลือวันนี้"
            />
          </div>
        </section>
      ) : (
        <Link to="/budget" className="flex min-h-[64px] items-center justify-between rounded-[24px] bg-coin px-5 py-4 font-head font-medium">
          ตั้งงบรายเดือน แล้วน้องกระรอกจะบอกงบรายวันให้
          <ChevronRight size={20} aria-hidden />
        </Link>
      )}
      </div>

      <form onSubmit={onSubmit} className="mt-4 flex items-center gap-2 rounded-[22px] bg-card p-2 pl-4 shadow-[0_2px_10px_rgba(74,37,17,0.05)]">
        <label htmlFor="quick" className="sr-only">
          จดด่วน
        </label>
        <input
          id="quick"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={listening ? 'กำลังฟัง… พูดได้เลย' : 'พิมพ์ เช่น “ข้าวมันไก่ 50”'}
          enterKeyHint="done"
          autoComplete="off"
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#86694F]"
        />
        {Speech && (
          <IconButton label={listening ? 'หยุดฟัง' : 'พูดเพื่อจด'} onClick={toggleMic} className={listening ? 'bg-squirrel' : 'bg-squirrel-soft'}>
            <Mic size={22} aria-hidden />
          </IconButton>
        )}
        <Link to="/scan" aria-label="สแกนสลิป" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-squirrel-soft">
          <ScanLine size={22} aria-hidden />
        </Link>
      </form>
      </div>

      <section className="mt-5 lg:mt-0 lg:rounded-[24px] lg:bg-card lg:p-5" aria-label="รายการล่าสุด">
        {txsRaw && txs.length === 0 && (
          <EmptyState title="ยังไม่มีรายการเลย" text={'ลองพิมพ์ "ข้าวมันไก่ 50" ในช่องจดด่วน หรือกดปุ่ม + เพิ่มรายการ'} />
        )}
        {groups.map((g, i) => (
          <div key={g.key} className="mb-2">
            <div className="flex items-center justify-between py-1">
              <h2 className="font-head text-[20px] font-semibold">{g.label}</h2>
              {i === 0 && txs.length > 12 && (
                <button type="button" onClick={() => setShowAll((s) => !s)} className="min-h-[44px] px-1 font-head font-medium text-income">
                  {showAll ? 'ย่อ' : 'ดูทั้งหมด'}
                </button>
              )}
            </div>
            <div className="flex flex-col">
              {g.items.map((t) => (
                <TxRow
                  key={t.id}
                  tx={t}
                  cat={t.categoryId != null ? catMap.get(t.categoryId) : undefined}
                  wallets={walletMap}
                  onTap={() => edit(t)}
                  onDelete={() => remove(t)}
                  surface="bg-cream lg:bg-card"
                />
              ))}
            </div>
          </div>
        ))}
      </section>
      </div>
    </Page>
  )
}
