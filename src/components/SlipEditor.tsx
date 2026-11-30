import { useId, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { Category, Transaction, Wallet } from '../db/types'
import { guessCategory } from '../lib/guessCategory'
import { parseBaht, satangToBahtString } from '../lib/money'
import { toLocalInput } from '../lib/date'
import { defaultWalletId } from '../db/useTxActions'
import { slipRefOf, type SlipScan } from '../lib/slipPipeline'

export interface SlipDraft {
  kind: 'income' | 'expense'
  /** ข้อความบาท */
  amount: string
  recipient: string
  date: number
  channel: string
  categoryId?: number
  guessedCategoryId?: number
  walletId?: number
  slipRef?: string
}

export function draftFromScan(scan: SlipScan, cats: Category[], wallets: Wallet[], fallbackDate = Date.now()): SlipDraft {
  const d = scan.data
  const name = guessCategory(d.recipient, d.kind)
  const cat = cats.find((c) => c.kind === d.kind && c.name === name) ?? cats.find((c) => c.kind === d.kind)
  // สลิปโอนออก ส่วนใหญ่มาจากบัญชีธนาคาร
  const wallet = wallets.find((w) => w.type === 'bank')?.id ?? defaultWalletId(wallets, d.kind)
  return {
    kind: d.kind,
    amount: d.amount ? satangToBahtString(d.amount, 'auto').replace(/,/g, '') : '',
    recipient: d.recipient,
    date: d.date ?? fallbackDate,
    channel: d.channel,
    categoryId: cat?.id,
    guessedCategoryId: cat?.id,
    walletId: wallet,
    slipRef: slipRefOf(scan),
  }
}

export function draftToTx(d: SlipDraft, userId: number): Transaction | null {
  const amount = parseBaht(d.amount) ?? 0
  if (amount <= 0 || d.walletId == null) return null
  return {
    userId,
    kind: d.kind,
    amount,
    walletId: d.walletId,
    categoryId: d.categoryId,
    note: d.recipient.trim() || (d.kind === 'income' ? 'รับเงิน' : 'โอนเงิน') + (d.channel ? ` (${d.channel})` : ''),
    date: d.date,
    source: 'slip',
    slipRef: d.slipRef,
  }
}

function Row({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex min-h-[56px] items-center gap-3 border-b border-line py-1.5 last:border-0">
      <label htmlFor={id} className="w-20 shrink-0 text-[16px] text-muted">
        {label}
      </label>
      <div className="min-w-0 flex-1">{children(id)}</div>
    </div>
  )
}

const inputCls = 'h-11 w-full rounded-xl bg-transparent px-2 text-right font-head text-[16px] font-medium outline-none focus:bg-sand'

export function SlipEditor({
  draft,
  onChange,
  cats,
  wallets,
  sure,
}: {
  draft: SlipDraft
  onChange: (d: SlipDraft) => void
  cats: Category[]
  wallets: Wallet[]
  /** อ่านยอดตรงกันทั้งรอบข้อความเต็มและรอบตัวเลขล้วน */
  sure?: boolean
}) {
  const amountId = useId()
  const kindCats = cats.filter((c) => c.kind === draft.kind)
  const satang = parseBaht(draft.amount) ?? 0
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex gap-1" role="radiogroup" aria-label="ประเภท">
            {(['expense', 'income'] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={draft.kind === k}
                onClick={() => {
                  const c = cats.find((x) => x.kind === k)
                  onChange({ ...draft, kind: k, categoryId: c?.id, guessedCategoryId: undefined })
                }}
                className={`min-h-[36px] rounded-full px-3 text-[14px] ${draft.kind === k ? 'bg-choco text-white' : 'bg-sand text-choco'}`}
              >
                {k === 'expense' ? 'รายจ่าย' : 'รายรับ'}
              </button>
            ))}
          </div>
          <label htmlFor={amountId} className="sr-only">
            จำนวนเงิน (บาท)
          </label>
          <div className={`mt-1 flex items-center font-head text-[32px] leading-tight font-bold sm:text-[40px] ${draft.kind === 'expense' ? 'text-expense' : 'text-income'}`}>
            <span aria-hidden className="shrink-0 whitespace-nowrap">{draft.kind === 'expense' ? '−' : '+'}฿</span>
            <input
              id={amountId}
              inputMode="decimal"
              value={draft.amount}
              placeholder="0.00"
              onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && onChange({ ...draft, amount: e.target.value })}
              className="w-full min-w-0 bg-transparent text-[32px] outline-none placeholder:text-expense/40 sm:text-[40px]"
            />
          </div>
          {satang <= 0 && <p className="text-sm text-expense">อ่านยอดเงินไม่ได้ กรอกเองได้เลย</p>}
        </div>
        {sure != null && satang > 0 && (
          <span
            className={`shrink-0 rounded-full px-3 py-1.5 font-head text-[14px] font-semibold ${
              sure ? 'bg-income-soft text-income' : 'bg-squirrel-soft text-rust'
            }`}
          >
            {sure ? 'อ่านยอดตรงกัน 2 รอบ' : 'ตรวจยอดอีกครั้งนะ'}
          </span>
        )}
      </div>

      <div className="mt-3 rounded-[20px] bg-card px-4">
        <Row label="ผู้รับ">
          {(id) => <input id={id} className={inputCls} value={draft.recipient} placeholder="ไม่ระบุ" onChange={(e) => onChange({ ...draft, recipient: e.target.value })} />}
        </Row>
        <Row label="วันเวลา">
          {(id) => (
            <input
              id={id}
              type="datetime-local"
              className={inputCls}
              value={toLocalInput(draft.date)}
              onChange={(e) => e.target.value && onChange({ ...draft, date: new Date(e.target.value).getTime() })}
            />
          )}
        </Row>
        <Row label="ช่องทาง">
          {(id) => <input id={id} className={inputCls} value={draft.channel} placeholder="ไม่ระบุ" onChange={(e) => onChange({ ...draft, channel: e.target.value })} />}
        </Row>
        <Row label="หมวด">
          {(id) => (
            <div className="relative">
              <select
                id={id}
                value={draft.categoryId ?? ''}
                onChange={(e) => onChange({ ...draft, categoryId: Number(e.target.value) })}
                className="h-11 w-full appearance-none rounded-full border-2 border-choco bg-card pr-9 pl-4 text-right font-head text-[16px] font-medium"
              >
                {kindCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.id === draft.guessedCategoryId ? ' · แนะนำ' : ''}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" aria-hidden />
            </div>
          )}
        </Row>
        <Row label="กระเป๋า">
          {(id) => (
            <select id={id} value={draft.walletId ?? ''} onChange={(e) => onChange({ ...draft, walletId: Number(e.target.value) })} className={inputCls}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
        </Row>
      </div>
    </div>
  )
}
