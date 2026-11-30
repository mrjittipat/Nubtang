import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCategoryMap, useTransactionsRaw, useWalletMap } from '../db/hooks'
import { inMonth, monthTotals, spendByCategory } from '../db/calc'
import { CHART_COLORS } from '../db/defaults'
import { addMonths, monthKey, monthLabel } from '../lib/date'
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

  return (
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-head text-[26px] font-bold lg:text-[28px]">สรุป</h1>
        <div className="flex items-center gap-3">
          <Segmented
            className="hidden w-[240px] lg:flex"
            label="ประเภท"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'expense', label: 'รายจ่าย' },
              { value: 'income', label: 'รายรับ' },
            ]}
          />
          <div className="flex items-center rounded-2xl bg-card p-1">
            <IconButton label="เดือนก่อน" className="h-11 w-11" onClick={() => setMonth((m) => addMonths(m, -1))}>
              <ChevronLeft size={22} aria-hidden />
            </IconButton>
            <span className="min-w-[96px] text-center font-head text-[17px] font-semibold" aria-live="polite">
              {monthLabel(month)}
            </span>
            <IconButton label="เดือนถัดไป" className="h-11 w-11 disabled:opacity-30" disabled={month >= thisMonth} onClick={() => setMonth((m) => addMonths(m, 1))}>
              <ChevronRight size={22} aria-hidden />
            </IconButton>
          </div>
        </div>
      </header>

      <Segmented
        className="mt-4 md:max-w-[420px] lg:hidden"
        label="ประเภท"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: 'รายจ่าย' },
          { value: 'income', label: 'รายรับ' },
        ]}
      />

      {raw && total === 0 ? (
        <Card className="mt-4">
          <EmptyState title={`ยังไม่มี${kind === 'expense' ? 'รายจ่าย' : 'รายรับ'}ใน${monthLabel(month)}`} text="จดรายการแรกแล้วกลับมาดูสรุปสวย ๆ ได้ที่นี่" />
        </Card>
      ) : (
        <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
          <Card className="p-5 md:p-6">
            <Donut data={chart} centerLabel={kind === 'expense' ? 'ใช้ไปทั้งหมด' : 'รับทั้งหมด'} centerValue={fmt(total)} />
            {prevTotal > 0 && diff !== 0 && (
              <div className={`mt-5 flex items-center gap-3 rounded-[18px] p-3 ${(kind === 'expense') === diff > 0 ? 'bg-income-soft' : 'bg-squirrel-soft'}`}>
                <Mascot size={52} className="border-2 border-white" />
                <p className="text-[15px]">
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

          <ul className="mt-4 flex flex-col lg:mt-0 lg:rounded-[22px] lg:bg-card lg:px-5 lg:py-2">
            {rows.map((r, i) => {
              const c = catMap.get(r.categoryId)
              return (
                <li key={r.categoryId}>
                  <button
                    type="button"
                    onClick={() => setOpenCat(r.categoryId)}
                    className="-mx-2 flex min-h-[56px] w-[calc(100%+16px)] items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-sand/50 sm:gap-3"
                    aria-label={`${c?.name ?? 'ไม่ระบุหมวด'} ${Math.round((r.total / total) * 100)}% ${fmt(r.total)} ดูรายการ`}
                  >
                    <span className="h-4 w-4 shrink-0 rounded-[5px]" style={{ background: colorOf(i) }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[16px] sm:text-[18px]">{c?.name ?? 'ไม่ระบุหมวด'}</span>
                    <span className="w-10 shrink-0 text-right text-sm text-muted tabular sm:w-12 sm:text-base">{Math.round((r.total / total) * 100)}%</span>
                    <span className="min-w-[80px] shrink-0 text-right font-head text-[16px] font-semibold tabular sm:min-w-[96px] sm:text-[18px]">{fmt(r.total)}</span>
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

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
