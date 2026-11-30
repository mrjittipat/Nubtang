import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCategoryMap, useTransactionsRaw, useWalletMap } from '../db/hooks'
import { inMonth, monthTotals, spendByCategory } from '../db/calc'
import { CHART_COLORS } from '../db/defaults'
import { addMonths, monthKey, monthLabel, monthLabelShort } from '../lib/date'
import { fmt } from '../lib/money'
import { Donut } from '../components/Donut'
import { Card, EmptyState, IconButton, Mascot, Segmented, Sheet } from '../components/ui'
import { TxRow } from '../components/TxRow'
import { useTxActions } from '../db/useTxActions'
import { Page } from '../components/AppShell'

const DONUT = ['#4A2511', '#2F7A4A', '#F5C518', '#E8862E', '#B5531A']

export default function Summary() {
  const raw = useTransactionsRaw()
  const txs = useMemo(() => raw ?? [], [raw])
  const catMap = useCategoryMap()
  const walletMap = useWalletMap()
  const { edit, remove } = useTxActions()
  const [month, setMonth] = useState(() => monthKey(Date.now()))
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [openCat, setOpenCat] = useState<number | null>(null)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const thisMonth = monthKey(Date.now())

  const rows = useMemo(() => spendByCategory(txs, month, kind), [txs, month, kind])
  const total = rows.reduce((a, r) => a + r.total, 0)
  const prev = monthTotals(txs, addMonths(month, -1))
  const prevTotal = kind === 'expense' ? prev.expense : prev.income

  // โดนัท: 4 หมวดแรก + รวมที่เหลือ
  const chart = useMemo(() => {
    const top = rows.slice(0, rows.length > 5 ? 4 : 5).map((r, i) => ({
      value: r.total,
      color: DONUT[i],
      label: catMap.get(r.categoryId)?.name ?? 'ไม่ระบุหมวด',
    }))
    if (rows.length > 5) top.push({ value: rows.slice(4).reduce((a, r) => a + r.total, 0), color: DONUT[4], label: 'หมวดอื่น ๆ' })
    return top
  }, [rows, catMap])

  const colorOf = (i: number) => (rows.length > 5 && i >= 4 ? DONUT[4] : DONUT[i] ?? CHART_COLORS[i % CHART_COLORS.length])

  const diff = prevTotal - total
  const catTxs = openCat == null ? [] : txs.filter((t) => t.kind === kind && (t.categoryId ?? 0) === openCat && inMonth(t, month))

  // แนวโน้ม 6 เดือนย้อนหลังนับจากเดือนที่เลือก
  const trend6 = useMemo(() => {
    const list = [-5, -4, -3, -2, -1, 0].map((d) => {
      const m = addMonths(month, d)
      const t = monthTotals(txs, m)
      return { month: m, label: monthLabelShort(m), income: t.income, expense: t.expense }
    })
    const maxVal = Math.max(1, ...list.flatMap((x) => [x.income, x.expense]))
    return { list, maxVal }
  }, [txs, month])

  return (
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-head text-[26px] font-bold whitespace-nowrap lg:text-[28px]">สรุป</h1>
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden w-[240px] lg:block">
            <Segmented
              label="ประเภท"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'expense', label: 'รายจ่าย' },
                { value: 'income', label: 'รายรับ' },
              ]}
            />
          </div>
          <div className="flex items-center rounded-2xl border border-line/70 bg-card p-1 shadow-[0_2px_8px_rgba(74,37,17,0.04)]">
            <IconButton label="เดือนก่อน" className="h-10 w-10 border-0 shadow-none" onClick={() => setMonth((m) => addMonths(m, -1))}>
              <ChevronLeft size={20} aria-hidden />
            </IconButton>
            <span className="min-w-[88px] px-1 text-center font-head text-[15px] font-semibold whitespace-nowrap sm:min-w-[96px] sm:text-[17px]" aria-live="polite">
              {monthLabel(month)}
            </span>
            <IconButton label="เดือนถัดไป" className="h-10 w-10 border-0 shadow-none disabled:opacity-30" disabled={month >= thisMonth} onClick={() => setMonth((m) => addMonths(m, 1))}>
              <ChevronRight size={20} aria-hidden />
            </IconButton>
          </div>
        </div>
      </header>

      <div className="mt-4 md:max-w-[420px] lg:hidden">
        <Segmented
          label="ประเภท"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'expense', label: 'รายจ่าย' },
            { value: 'income', label: 'รายรับ' },
          ]}
        />
      </div>

      {raw && total === 0 ? (
        <Card className="mt-5">
          <EmptyState title={`ยังไม่มี${kind === 'expense' ? 'รายจ่าย' : 'รายรับ'}ใน${monthLabel(month)}`} text="จดรายการแรกแล้วกลับมาดูสรุปสวย ๆ ได้ที่นี่" />
        </Card>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="hero-choco rounded-[22px] p-4 text-white">
              <p className="text-xs text-white/75">{kind === 'expense' ? 'รายจ่ายรวม' : 'รายรับรวม'}</p>
              <p className="mt-1 truncate font-head text-[24px] font-bold tabular">{fmt(total)}</p>
            </div>
            <Card className="p-4">
              <p className="text-xs text-muted">เทียบเดือนก่อน</p>
              <p className={`mt-1 truncate font-head text-[22px] font-bold tabular ${prevTotal === 0 ? 'text-muted' : (kind === 'expense') === diff > 0 ? 'text-income' : 'text-rust'}`}>
                {prevTotal === 0 ? '—' : `${diff > 0 ? '−' : '+'}${fmt(Math.abs(diff))}`}
              </p>
            </Card>
            <Card className="col-span-2 p-4 sm:col-span-1">
              <p className="text-xs text-muted">หมวดอันดับ 1</p>
              <p className="mt-1 truncate font-head text-[20px] font-bold text-brand">
                {rows[0] ? `${catMap.get(rows[0].categoryId)?.name ?? 'ไม่ระบุหมวด'} (${Math.round((rows[0].total / total) * 100)}%)` : '—'}
              </p>
            </Card>
          </div>

          <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-6">
            <Card className="p-5 md:p-6">
              <Donut
                data={chart}
                activeIndex={hoverIdx}
                onHover={setHoverIdx}
                centerLabel={hoverIdx != null && chart[hoverIdx] ? chart[hoverIdx].label : kind === 'expense' ? 'ใช้ไปทั้งหมด' : 'รับทั้งหมด'}
                centerValue={hoverIdx != null && chart[hoverIdx] ? fmt(chart[hoverIdx].value) : fmt(total)}
                centerSub={hoverIdx != null && chart[hoverIdx] && total > 0 ? `${Math.round((chart[hoverIdx].value / total) * 100)}%` : undefined}
              />
              {prevTotal > 0 && diff !== 0 && (
                <div className={`mt-5 flex items-center gap-3 rounded-[18px] p-3 ${(kind === 'expense') === diff > 0 ? 'bg-income-soft' : 'bg-squirrel-soft'}`}>
                  <Mascot size={48} className="border-2 border-white" />
                  <p className="text-[14px] leading-snug">
                    {kind === 'expense' ? (
                      diff > 0 ? (
                        <>
                          ใช้น้อยกว่าเดือนที่แล้ว <b className="font-head text-income">{fmt(diff)}</b> เก่งมาก!
                        </>
                      ) : (
                        <>
                          ใช้มากกว่าเดือนที่แล้ว <b className="font-head text-rust">{fmt(-diff)}</b> ค่อย ๆ ลดกันนะ
                        </>
                      )
                    ) : diff < 0 ? (
                      <>
                        รับมากกว่าเดือนที่แล้ว <b className="font-head text-income">{fmt(-diff)}</b> ยอดเยี่ยม!
                      </>
                    ) : (
                      <>
                        รับน้อยกว่าเดือนที่แล้ว <b className="font-head text-rust">{fmt(diff)}</b>
                      </>
                    )}
                  </p>
                </div>
              )}
            </Card>

            <Card className="mt-4 p-4 lg:mt-0 lg:p-5">
              <h2 className="mb-2 font-head text-[17px] font-semibold">แยกตามหมวดหมู่</h2>
              <ul className="flex flex-col divide-y divide-line/60" onMouseLeave={() => setHoverIdx(null)}>
                {rows.map((r, i) => {
                  const c = catMap.get(r.categoryId)
                  const pct = Math.round((r.total / total) * 100)
                  const col = colorOf(i)
                  const chartIdx = rows.length > 5 && i >= 4 ? 4 : i
                  const highlighted = hoverIdx === chartIdx
                  return (
                    <li key={r.categoryId}>
                      <button
                        type="button"
                        onClick={() => setOpenCat(r.categoryId)}
                        onMouseEnter={() => setHoverIdx(chartIdx)}
                        className={`-mx-2 flex w-[calc(100%+16px)] cursor-pointer flex-col gap-1.5 rounded-xl px-2 py-3 text-left transition ${
                          highlighted ? 'bg-sand/70' : 'hover:bg-sand/45'
                        }`}
                        aria-label={`${c?.name ?? 'ไม่ระบุหมวด'} ${pct}% ${fmt(r.total)} ดูรายการ`}
                      >
                        <span className="flex w-full items-center gap-2.5">
                          <span className="h-3.5 w-3.5 shrink-0 rounded-[5px]" style={{ background: col }} aria-hidden />
                          <span className="min-w-0 flex-1 truncate font-head text-[16px] font-medium">{c?.name ?? 'ไม่ระบุหมวด'}</span>
                          <span className="w-10 shrink-0 text-right text-xs font-medium text-muted tabular">{pct}%</span>
                          <span className="min-w-[80px] shrink-0 text-right font-head text-[16px] font-semibold tabular">{fmt(r.total)}</span>
                          <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden />
                        </span>
                        <span className="block h-1.5 w-full overflow-hidden rounded-full bg-sand/80" aria-hidden>
                          <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: col }} />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Card>
          </div>
        </>
      )}

      <Card className="mt-5 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-head text-[17px] font-semibold">แนวโน้มรายรับ-รายจ่าย 6 เดือน</h2>
            <p className="text-xs text-muted">แตะที่เดือนเพื่อดูรายละเอียดเดือนนั้น</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-income" aria-hidden /> รายรับ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-squirrel" aria-hidden /> รายจ่าย
            </span>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-2 sm:gap-3" role="group" aria-label="กราฟแนวโน้ม 6 เดือน">
          {trend6.list.map((m) => {
            const incH = m.income > 0 ? Math.max(6, Math.round((m.income / trend6.maxVal) * 100)) : 0
            const expH = m.expense > 0 ? Math.max(6, Math.round((m.expense / trend6.maxVal) * 100)) : 0
            const isActive = m.month === month
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => setMonth(m.month)}
                title={`${m.label}: รายรับ ${fmt(m.income)} / รายจ่าย ${fmt(m.expense)}`}
                aria-label={`${m.label} รายรับ ${fmt(m.income)} รายจ่าย ${fmt(m.expense)}`}
                className={`flex cursor-pointer flex-col items-center rounded-2xl px-1 py-2 transition ${
                  isActive ? 'bg-sand/80 ring-1 ring-squirrel/50' : 'hover:bg-sand/40'
                }`}
              >
                <div className="flex h-28 w-full items-end justify-center gap-1 sm:h-36 sm:gap-1.5">
                  <span
                    className="w-2.5 rounded-t-md bg-income transition-[height] duration-300 sm:w-4"
                    style={{ height: `${incH}%` }}
                  />
                  <span
                    className="w-2.5 rounded-t-md bg-squirrel transition-[height] duration-300 sm:w-4"
                    style={{ height: `${expH}%` }}
                  />
                </div>
                <span className={`mt-2 truncate font-head text-[11px] sm:text-xs ${isActive ? 'font-bold text-choco' : 'text-muted'}`}>
                  {m.label}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      <Sheet open={openCat != null} onClose={() => setOpenCat(null)} title={`${catMap.get(openCat ?? -1)?.name ?? 'ไม่ระบุหมวด'} · ${monthLabel(month)}`}>
        <div className="flex flex-col">
          {catTxs.map((t) => (
            <TxRow key={t.id} tx={t} cat={catMap.get(t.categoryId ?? -1)} wallets={walletMap} showDate onTap={() => edit(t)} onDelete={() => remove(t)} />
          ))}
        </div>
      </Sheet>
    </Page>
  )
}
