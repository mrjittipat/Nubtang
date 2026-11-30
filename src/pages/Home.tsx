import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Bell, ChevronRight, Eye, EyeOff, Flame, Mic, ScanLine, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth, useUserId } from '../auth/AuthContext'
import { db } from '../db/db'
import { useCategories, useCategoryMap, useTransactionsRaw, useWalletMap, useWallets } from '../db/hooks'
import { dailyBudget, monthTotals } from '../db/calc'
import { defaultWalletId, useTxActions } from '../db/useTxActions'
import { dayKey, greeting, monthKey, relativeDayLabel, startOfDay, thaiDate, thaiMonth } from '../lib/date'
import { fmt, satangToBahtString } from '../lib/money'
import { parseQuickEntry } from '../lib/quickEntry'
import { playSound } from '../lib/celebrate'
import { useAnimatedSatang } from '../components/AnimatedAmount'
import { usePrivacy } from '../components/PrivacyContext'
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

function BigAmount({ satang, className = '' }: { satang: number; className?: string }) {
  const animated = useAnimatedSatang(satang)
  const s = satangToBahtString(Math.abs(animated), 'always')
  const [whole, frac] = s.split('.')
  return (
    <p className={`font-head text-[clamp(30px,9vw,44px)] leading-tight font-bold tabular lg:text-[clamp(32px,3.2vw,44px)] ${className}`}>
      {animated < 0 ? '−' : ''}฿{whole}
      <span className="text-[0.6em] opacity-80">.{frac}</span>
    </p>
  )
}

export default function Home() {
  const { user } = useAuth()
  const uid = useUserId()
  const toast = useToast()
  const { hidden, toggle: togglePrivacy, maskCls } = usePrivacy()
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
    playSound('coin')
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

  // ค้นหา & กรองรายการ
  const [search, setSearch] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterKind, setFilterKind] = useState<'all' | 'expense' | 'income' | 'transfer'>('all')
  const [filterCat, setFilterCat] = useState<string>('')
  const [filterWallet, setFilterWallet] = useState<string>('')
  const activeFilterCount = (filterKind !== 'all' ? 1 : 0) + (filterCat ? 1 : 0) + (filterWallet ? 1 : 0)
  const hasQueryOrFilter = search.trim().length > 0 || activeFilterCount > 0

  function clearFilters() {
    setSearch('')
    setFilterKind('all')
    setFilterCat('')
    setFilterWallet('')
  }

  const filteredTxs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return txs.filter((t) => {
      if (filterKind !== 'all' && t.kind !== filterKind) return false
      if (filterCat && String(t.categoryId ?? '') !== filterCat) return false
      if (filterWallet && String(t.walletId) !== filterWallet && String(t.toWalletId ?? '') !== filterWallet) return false
      if (q) {
        const catName = t.categoryId != null ? (catMap.get(t.categoryId)?.name ?? '') : ''
        const wName = walletMap.get(t.walletId)?.name ?? ''
        const hay = `${t.note} ${catName} ${wName} ${satangToBahtString(t.amount, 'auto')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [txs, search, filterKind, filterCat, filterWallet, catMap, walletMap])

  // รายการล่าสุดจัดกลุ่มตามวัน
  const [showAll, setShowAll] = useState(false)
  const groups = useMemo(() => {
    const list = filteredTxs.slice(0, showAll || hasQueryOrFilter ? 200 : 12)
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
  }, [filteredTxs, showAll, hasQueryOrFilter])

  // นับสถิติจดต่อเนื่อง (Streak)
  const streak = useMemo(() => {
    const days = new Set(txs.map((t) => dayKey(t.date)))
    if (days.size === 0) return 0
    const DAY = 86400000
    let cur = startOfDay(now)
    if (!days.has(dayKey(cur))) cur -= DAY
    let count = 0
    while (days.has(dayKey(cur))) {
      count++
      cur -= DAY
    }
    return count
  }, [txs, now])

  // น้องกระรอกโต้ตอบ (แตะแล้วพูดแซว/ให้กำลังใจตามข้อมูลจริง)
  const [coachIdx, setCoachIdx] = useState<number | null>(null)
  const [bouncing, setBouncing] = useState(false)
  const coachLines = useMemo(() => {
    const lines: string[] = []
    const todayStart = startOfDay(now)
    const todayExp = txs.filter((t) => t.kind === 'expense' && t.date >= todayStart).reduce((a, t) => a + t.amount, 0)
    if (todayExp === 0) lines.push('วันนี้ยังไม่ได้เสียเงินเลย เก่งมาก! ลองแบ่งไปหยอดกระปุกไหม')
    else lines.push(`วันนี้ใช้ไปแล้ว ${fmt(todayExp)} ค่อย ๆ ดูงบกันนะ`)
    if (daily) {
      if (daily.leftToday >= 0) lines.push(`วันนี้ยังเหลืองบใช้อีก ${fmt(daily.leftToday)} สบาย ๆ เลย!`)
      else lines.push(`วันนี้ใช้เกินงบไป ${fmt(-daily.leftToday)} พรุ่งนี้ค่อยเบา ๆ มือนะ`)
    }
    if (totals.net > 0) lines.push(`เดือนนี้ยังมีเงินเหลือ ${fmt(totals.net)} น้องกระรอกภูมิใจมาก!`)
    else if (totals.expense > 0) lines.push('เดือนนี้รายจ่ายแซงรายรับแล้ว ลองเช็กสรุปดูว่าหนักหมวดไหนนะ')
    lines.push('รู้ไหม? พิมพ์ "กาแฟ 65" ในช่องจดด่วนแล้วกด Enter บันทึกได้ใน 3 วิ!')
    lines.push('ลากกระเป๋าเงินไปวางบนกระปุกในหน้ากระปุก & งบ เพื่อหยอดเงินได้ด้วยนะ!')
    return lines
  }, [txs, now, daily, totals])

  function pokeMascot() {
    playSound('pop')
    setBouncing(false)
    requestAnimationFrame(() => setBouncing(true))
    setCoachIdx((cur) => (cur == null ? 0 : (cur + 1) % coachLines.length))
  }

  return (
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-7">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={pokeMascot}
          aria-label="แตะน้องกระรอกเพื่อฟังคำแนะนำ"
          title="แตะน้องกระรอกดูสิ!"
          className={`cursor-pointer rounded-full ring-2 ring-coin/55 transition hover:scale-105 active:scale-95 ${bouncing ? 'anim-mascot-bounce' : ''}`}
          onAnimationEnd={() => setBouncing(false)}
        >
          <Mascot size={52} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{greeting()}</p>
          <p className="truncate font-head text-[24px] leading-tight font-bold text-brand">{user?.nickname ?? 'Nubtung'}</p>
        </div>
        {streak > 0 && (
          <span
            title={`จดบัญชีต่อเนื่อง ${streak} วัน`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-squirrel/40 bg-squirrel-soft px-3 py-1 font-head text-xs font-semibold whitespace-nowrap text-rust shadow-[0_2px_10px_rgba(232,134,46,0.16)] sm:text-sm"
          >
            <Flame size={15} className="fill-squirrel text-squirrel" aria-hidden />
            {streak} วัน
          </span>
        )}
        <span className="hidden shrink-0 rounded-full border border-line/80 bg-card px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-muted shadow-[0_2px_8px_rgba(74,37,17,0.04)] sm:inline-block">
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

      {coachIdx != null && (
        <div
          key={coachIdx}
          role="status"
          className="anim-speech-pop relative mt-3.5 flex items-center justify-between gap-3 rounded-[22px] rounded-tl-[10px] border-[1.5px] border-coin/85 bg-[#FFF4CF] px-4 py-3 text-sm text-choco shadow-[0_8px_22px_rgba(232,134,46,0.16)]"
        >
          {/* หางกล่องคำพูดชี้ขึ้นไปหาน้องกระรอก */}
          <span
            aria-hidden
            className="pointer-events-none absolute -top-[8.5px] left-[19px] h-4 w-4 rotate-45 rounded-tl-[4px] border-t-[1.5px] border-l-[1.5px] border-coin/85 bg-[#FFF4CF]"
          />
          <p className="relative flex-1 leading-snug">
            <b className="font-head font-semibold text-brand">น้องกระรอก:</b> {coachLines[coachIdx]}
          </p>
          <button
            type="button"
            aria-label="ปิดข้อความน้องกระรอก"
            onClick={() => setCoachIdx(null)}
            className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-choco/10"
          >
            <X size={15} aria-hidden />
          </button>
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="hero-choco flex flex-col justify-between rounded-[28px] p-5 text-white sm:p-6" aria-label="ภาพรวมเดือนนี้">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <p className="truncate text-[14px] font-medium text-white/75">คงเหลือเดือน {thaiMonth(now)}</p>
                <button
                  type="button"
                  onClick={togglePrivacy}
                  aria-label={hidden ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}
                  title={hidden ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white/85 transition hover:bg-white/20"
                >
                  {hidden ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                </button>
              </div>
              <Link
                to="/wallets"
                className="inline-flex min-h-[34px] shrink-0 items-center gap-0.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 whitespace-nowrap"
              >
                ทุกกระเป๋า <ChevronRight size={15} aria-hidden />
              </Link>
            </div>
            <div className="mt-1">
              <BigAmount satang={totals.net} className={maskCls} />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-income shadow-sm sm:h-10 sm:w-10">
                <ArrowUp size={18} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-white/75">รายรับ</span>
                <span className={`block truncate font-head text-[16px] font-semibold tabular sm:text-[18px] ${maskCls}`}>{fmt(totals.income)}</span>
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-squirrel text-choco shadow-sm sm:h-10 sm:w-10">
                <ArrowDown size={18} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-white/75">รายจ่าย</span>
                <span className={`block truncate font-head text-[16px] font-semibold tabular sm:text-[18px] ${maskCls}`}>{fmt(totals.expense)}</span>
              </span>
            </div>
          </div>
        </section>

        {daily ? (
          <section className="hero-coin flex flex-col justify-between rounded-[28px] p-5 text-choco sm:p-6" aria-label="งบวันนี้">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-head text-[16px] font-semibold">{daily.leftToday >= 0 ? 'วันนี้ใช้ได้อีก' : 'วันนี้ใช้เกินงบ'}</p>
              <span className={`rounded-full bg-choco/10 px-2.5 py-0.5 text-xs font-medium ${maskCls}`}>งบวันละ {fmt(daily.perDay)}</span>
            </div>
            <p className={`my-2 font-head text-[36px] leading-tight font-bold tabular ${maskCls}`}>{fmt(Math.abs(daily.leftToday))}</p>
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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-head text-[19px] font-bold">รายการล่าสุด</h2>
            {txs.length > 0 && (
              <span className="rounded-full bg-sand px-2.5 py-0.5 font-head text-xs font-semibold text-muted tabular">
                {hasQueryOrFilter ? `พบ ${filteredTxs.length}` : txs.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {txs.length > 0 && (
              <button
                type="button"
                onClick={() => setFilterOpen((v) => !v)}
                aria-expanded={filterOpen}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-3 font-head text-sm font-medium transition ${
                  filterOpen || activeFilterCount > 0 ? 'bg-choco text-white' : 'bg-sand/80 text-choco hover:bg-sand'
                }`}
              >
                <SlidersHorizontal size={15} aria-hidden />
                กรอง
                {activeFilterCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-coin px-1 text-xs font-bold text-choco">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}
            {!hasQueryOrFilter && txs.length > 12 && (
              <button
                type="button"
                onClick={() => setShowAll((s) => !s)}
                className="min-h-[38px] cursor-pointer rounded-full bg-income-soft px-3.5 font-head text-sm font-semibold text-income transition hover:brightness-95"
              >
                {showAll ? 'ย่อรายการ' : 'ดูทั้งหมด'}
              </button>
            )}
          </div>
        </div>

        {txs.length > 0 && (
          <div className="mb-3 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-line/80 bg-cream/70 px-3.5 transition focus-within:border-squirrel focus-within:bg-card focus-within:ring-4 focus-within:ring-squirrel/10">
              <Search size={17} className="shrink-0 text-muted" aria-hidden />
              <label htmlFor="tx-search" className="sr-only">
                ค้นหารายการ
              </label>
              <input
                id="tx-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อรายการ, หมวดหมู่, กระเป๋า หรือยอดเงิน…"
                className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#86694F]"
              />
              {search && (
                <button
                  type="button"
                  aria-label="ล้างคำค้น"
                  onClick={() => setSearch('')}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-sand"
                >
                  <X size={16} aria-hidden />
                </button>
              )}
            </div>

            {filterOpen && (
              <div className="rounded-2xl border border-line/70 bg-cream/80 p-3">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="กรองตามประเภท">
                  {(
                    [
                      ['all', 'ทั้งหมด'],
                      ['expense', 'รายจ่าย'],
                      ['income', 'รายรับ'],
                      ['transfer', 'โอน'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFilterKind(k)}
                      className={`min-h-[36px] cursor-pointer rounded-full px-3.5 font-head text-sm font-medium transition ${
                        filterKind === k ? 'bg-choco text-white' : 'bg-card text-choco border border-line/80 hover:bg-sand/60'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <select
                    aria-label="กรองตามหมวดหมู่"
                    value={filterCat}
                    onChange={(e) => setFilterCat(e.target.value)}
                    className="h-11 w-full rounded-xl border border-line bg-card px-3 text-base outline-none focus:border-squirrel"
                  >
                    <option value="">ทุกหมวดหมู่</option>
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.kind === 'income' ? 'รายรับ' : 'รายจ่าย'})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="กรองตามกระเป๋าเงิน"
                    value={filterWallet}
                    onChange={(e) => setFilterWallet(e.target.value)}
                    className="h-11 w-full rounded-xl border border-line bg-card px-3 text-base outline-none focus:border-squirrel"
                  >
                    <option value="">ทุกกระเป๋าเงิน</option>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                {hasQueryOrFilter && (
                  <div className="mt-2 flex justify-end">
                    <button type="button" onClick={clearFilters} className="min-h-[36px] px-2 font-head text-sm font-medium text-rust hover:underline">
                      ล้างตัวกรองทั้งหมด
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {txsRaw && txs.length === 0 && (
          <EmptyState title="ยังไม่มีรายการเลย" text={'ลองพิมพ์ "ข้าวมันไก่ 50" ในช่องจดด่วนด้านบน หรือกดปุ่ม + เพิ่มรายการ'} />
        )}

        {txs.length > 0 && filteredTxs.length === 0 && (
          <div className="flex flex-col items-center py-8 text-center">
            <p className="font-head text-lg font-semibold">ไม่พบรายการที่ตรงกัน</p>
            <p className="mt-1 text-sm text-muted">ลองเปลี่ยนคำค้นหรือล้างตัวกรองดูนะ</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 min-h-[42px] rounded-2xl bg-sand px-4 font-head text-sm font-semibold text-choco hover:bg-[#EFE0C5]"
            >
              ล้างตัวกรอง
            </button>
          </div>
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
