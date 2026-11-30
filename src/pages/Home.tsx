import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Bell, ChevronRight, Mic, ScanLine, Sparkles } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth, useUserId } from '../auth/AuthContext'
import { db } from '../db/db'
import { useCategories, useCategoryMap, useTransactionsRaw, useWalletMap, useWallets } from '../db/hooks'
import { dailyBudget, monthTotals } from '../db/calc'
import { defaultWalletId, useTxActions } from '../db/useTxActions'
import { dayKey, greeting, monthKey, relativeDayLabel, startOfDay, thaiDate, thaiMonth } from '../lib/date'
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
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-7">
      <header className="flex items-center gap-3">
        <span className="rounded-full ring-2 ring-coin/45">
          <Mascot size={52} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{greeting()}</p>
          <p className="truncate font-head text-[24px] leading-tight font-bold text-brand">{user?.nickname ?? 'Nubtung'}</p>
        </div>
        <span className="hidden rounded-full border border-line/80 bg-card px-3.5 py-1.5 text-sm font-medium text-muted shadow-[0_2px_8px_rgba(74,37,17,0.04)] sm:inline-block">
          {thaiDate(now)}
        </span>
        <IconButton
          label={billDueSoon ? 'การแจ้งเตือน: มีบิลใกล้ครบกำหนด' : 'การแจ้งเตือน'}
          className="relative"
          onClick={() => toast.show(billDueSoon ? 'มีบิลใกล้ครบกำหนด ดูได้ที่หน้ากระปุก' : 'ยังไม่มีการแจ้งเตือนใหม่')}
        >
          <Bell size={20} aria-hidden />
          {billDueSoon && <span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-expense ring-2 ring-card" />}
        </IconButton>
      </header>

      <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="hero-choco flex flex-col justify-between rounded-[28px] p-5 text-white sm:p-6" aria-label="ภาพรวมเดือนนี้">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[14px] font-medium text-white/75">คงเหลือเดือน {thaiMonth(now)}</p>
              <Link
                to="/wallets"
                className="inline-flex min-h-[34px] shrink-0 items-center gap-0.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 whitespace-nowrap"
              >
                ทุกกระเป๋า <ChevronRight size={15} aria-hidden />
              </Link>
            </div>
            <div className="mt-1">
              <BigAmount satang={totals.net} />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-income shadow-sm sm:h-10 sm:w-10">
                <ArrowUp size={18} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-white/75">รายรับ</span>
                <span className="block truncate font-head text-[16px] font-semibold tabular sm:text-[18px]">{fmt(totals.income)}</span>
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-squirrel text-choco shadow-sm sm:h-10 sm:w-10">
                <ArrowDown size={18} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-white/75">รายจ่าย</span>
                <span className="block truncate font-head text-[16px] font-semibold tabular sm:text-[18px]">{fmt(totals.expense)}</span>
              </span>
            </div>
          </div>
        </section>

        {daily ? (
          <section className="hero-coin flex flex-col justify-between rounded-[28px] p-5 text-choco sm:p-6" aria-label="งบวันนี้">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-head text-[16px] font-semibold">{daily.leftToday >= 0 ? 'วันนี้ใช้ได้อีก' : 'วันนี้ใช้เกินงบ'}</p>
              <span className="rounded-full bg-choco/10 px-2.5 py-0.5 text-xs font-medium">งบวันละ {fmt(daily.perDay)}</span>
            </div>
            <p className="my-2 font-head text-[36px] leading-tight font-bold tabular">{fmt(Math.abs(daily.leftToday))}</p>
            <div>
              <ProgressBar
                value={daily.perDay > 0 ? Math.max(0, daily.leftToday) / daily.perDay : 0}
                color="#4A2511"
                track="rgba(74,37,17,0.16)"
                height={10}
                label="งบที่เหลือวันนี้"
              />
              <p className="mt-2 text-xs font-medium text-choco/75">เหลืออีก {daily.daysLeft} วันในเดือนนี้</p>
            </div>
          </section>
        ) : (
          <Link
            to="/budget"
            className="hero-coin group flex flex-col justify-between rounded-[28px] p-5 text-choco transition hover:-translate-y-0.5 sm:p-6"
          >
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-choco/12 px-3 py-1 font-head text-xs font-semibold">
              <Sparkles size={14} aria-hidden /> ตัวช่วยคุมงบ
            </span>
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <p className="font-head text-[19px] leading-snug font-bold">ตั้งงบรายเดือน</p>
                <p className="mt-1 text-sm text-choco/80">แล้วน้องกระรอกจะคำนวณงบรายวันให้</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-choco text-coin transition group-hover:translate-x-0.5">
                <ChevronRight size={20} aria-hidden />
              </span>
            </div>
          </Link>
        )}
      </div>

      <form
        onSubmit={onSubmit}
        className="mt-4 flex items-center gap-2 rounded-[24px] border border-line/80 bg-card p-2 pl-4 shadow-[0_6px_24px_rgba(74,37,17,0.06)] transition focus-within:border-squirrel focus-within:ring-4 focus-within:ring-squirrel/15"
      >
        <Sparkles size={18} className="shrink-0 text-squirrel" aria-hidden />
        <label htmlFor="quick" className="sr-only">
          จดด่วน
        </label>
        <input
          id="quick"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={listening ? 'กำลังฟัง… พูดได้เลย' : 'จดด่วน เช่น “ข้าวมันไก่ 50” แล้วกด Enter'}
          enterKeyHint="done"
          autoComplete="off"
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#86694F]"
        />
        {Speech && (
          <IconButton label={listening ? 'หยุดฟัง' : 'พูดเพื่อจด'} onClick={toggleMic} className={listening ? 'border-squirrel bg-squirrel text-choco' : 'border-transparent bg-squirrel-soft text-rust'}>
            <Mic size={20} aria-hidden />
          </IconButton>
        )}
        <Link
          to="/scan"
          aria-label="สแกนสลิป"
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-squirrel-soft px-3.5 font-head text-sm font-semibold text-rust transition hover:bg-squirrel/30"
        >
          <ScanLine size={19} aria-hidden />
          <span className="hidden sm:inline">สแกนสลิป</span>
        </Link>
      </form>

      <section className="mt-5 rounded-[26px] border border-line/75 bg-card p-4 shadow-[0_4px_24px_rgba(74,37,17,0.05)] sm:p-6" aria-label="รายการล่าสุด">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-head text-[19px] font-bold">รายการล่าสุด</h2>
            {txs.length > 0 && (
              <span className="rounded-full bg-sand px-2.5 py-0.5 font-head text-xs font-semibold text-muted tabular">
                {txs.length}
              </span>
            )}
          </div>
          {txs.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="min-h-[38px] rounded-full bg-income-soft px-3.5 font-head text-sm font-semibold text-income transition hover:brightness-95"
            >
              {showAll ? 'ย่อรายการ' : 'ดูทั้งหมด'}
            </button>
          )}
        </div>

        {txsRaw && txs.length === 0 && (
          <EmptyState title="ยังไม่มีรายการเลย" text={'ลองพิมพ์ "ข้าวมันไก่ 50" ในช่องจดด่วนด้านบน หรือกดปุ่ม + เพิ่มรายการ'} />
        )}

        {groups.map((g) => (
          <div key={g.key} className="mb-4 last:mb-0">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="rounded-full bg-cream px-3 py-0.5 font-head text-xs font-semibold text-muted">{g.label}</span>
              <span className="h-px flex-1 bg-line/70" aria-hidden />
            </div>
            <div className="flex flex-col divide-y divide-line/50">
              {g.items.map((t) => (
                <TxRow
                  key={t.id}
                  tx={t}
                  cat={t.categoryId != null ? catMap.get(t.categoryId) : undefined}
                  wallets={walletMap}
                  onTap={() => edit(t)}
                  onDelete={() => remove(t)}
                  surface="bg-card"
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    </Page>
  )
}
