import { useRef, useState, type PointerEvent } from 'react'
import { ArrowLeftRight, Trash2 } from 'lucide-react'
import type { Category, Transaction, Wallet } from '../db/types'
import { Icon } from './Icon'
import { fmtSigned, fmt } from '../lib/money'
import { hhmm, relativeDayLabel } from '../lib/date'
import { softColor } from '../db/defaults'

export function CategoryTile({ cat, size = 48, transfer = false }: { cat?: Category; size?: number; transfer?: boolean }) {
  const bg = transfer ? '#F6E6CF' : cat ? softColor(cat.color) : '#F6E6CF'
  return (
    <span className="flex shrink-0 items-center justify-center rounded-2xl text-choco" style={{ width: size, height: size, background: bg }}>
      {transfer ? <ArrowLeftRight size={size * 0.45} aria-hidden /> : <Icon name={cat?.icon ?? 'Ellipsis'} size={size * 0.45} />}
    </span>
  )
}

export function txTitle(t: Transaction, cat?: Category) {
  return t.note || (t.kind === 'transfer' ? 'โอนระหว่างกระเป๋า' : cat?.name ?? 'ไม่ระบุหมวด')
}

/** แถวรายการ: แตะเพื่อแก้ไข ปัดซ้ายเพื่อลบ */
export function TxRow({
  tx,
  cat,
  wallets,
  onTap,
  onDelete,
  showDate = false,
  compact = false,
  surface = 'bg-cream',
}: {
  surface?: string
  tx: Transaction
  cat?: Category
  wallets?: Map<number, Wallet>
  onTap?: () => void
  onDelete?: () => void
  showDate?: boolean
  compact?: boolean
}) {
  const [dx, setDx] = useState(0)
  const start = useRef<{ x: number; y: number; base: number; horiz: boolean | null } | null>(null)
  const moved = useRef(false)
  const REVEAL = 88

  const isTransfer = tx.kind === 'transfer'
  const when = showDate ? `${relativeDayLabel(tx.date)}${relativeDayLabel(tx.date) === 'วันนี้' ? ' ' + hhmm(tx.date) : ''}` : hhmm(tx.date)
  let sub: string
  if (isTransfer) {
    const from = wallets?.get(tx.walletId)?.name
    const to = tx.toWalletId != null ? wallets?.get(tx.toWalletId)?.name : undefined
    sub = from && to ? `${when} · ${from} → ${to}` : when
  } else sub = `${cat?.name ?? 'ไม่ระบุหมวด'} · ${when}`

  function down(e: PointerEvent) {
    if (!onDelete) return
    start.current = { x: e.clientX, y: e.clientY, base: dx, horiz: null }
    moved.current = false
  }
  function move(e: PointerEvent) {
    const s = start.current
    if (!s) return
    const ddx = e.clientX - s.x
    const ddy = e.clientY - s.y
    if (s.horiz == null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) {
      s.horiz = Math.abs(ddx) > Math.abs(ddy)
      if (s.horiz) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    if (s.horiz) {
      moved.current = true
      setDx(Math.max(-REVEAL - 20, Math.min(0, s.base + ddx)))
    }
  }
  function up() {
    if (!start.current) return
    start.current = null
    setDx((v) => (v < -REVEAL / 2 ? -REVEAL : 0))
  }

  return (
    <div className="group relative overflow-hidden rounded-2xl">
      {onDelete && dx !== 0 && (
        <button
          type="button"
          onClick={onDelete}
          tabIndex={dx === 0 ? -1 : 0}
          aria-hidden={dx === 0}
          className="absolute inset-y-0 right-0 flex w-[88px] flex-col items-center justify-center gap-0.5 bg-expense text-sm text-white"
        >
          <Trash2 size={20} aria-hidden />
          ลบ
        </button>
      )}
      <div
        className={`relative flex touch-pan-y items-center gap-2 rounded-2xl ${surface} ${compact ? 'py-2.5' : 'py-2'} transition-[transform,background-color] lg:px-2 lg:hover:bg-sand/40`}
        style={{ transform: `translateX(${dx}px)`, transitionDuration: start.current ? '0ms' : '180ms' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <button
          type="button"
          className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left"
          onClick={() => {
            if (moved.current) return
            if (dx !== 0) setDx(0)
            else onTap?.()
          }}
          aria-label={`${txTitle(tx, cat)} ${fmt(tx.amount)} แตะเพื่อแก้ไข`}
        >
          {!compact && <CategoryTile cat={cat} transfer={isTransfer} />}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-head text-[17px] font-medium">{txTitle(tx, cat)}</span>
            <span className="block truncate text-sm text-muted">{sub}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {isTransfer && <span className="hidden rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-muted sm:inline-block">โอนภายใน</span>}
            <span
              className={`font-head text-[17px] font-semibold tabular ${
                isTransfer ? 'text-muted' : tx.kind === 'income' ? 'text-income' : 'text-expense'
              }`}
            >
              {isTransfer ? fmt(tx.amount) : fmtSigned(tx.amount, tx.kind === 'income')}
            </span>
          </span>
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`ลบ ${txTitle(tx, cat)}`}
            title="ลบรายการ"
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted opacity-0 transition hover:bg-expense-soft hover:text-expense focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 lg:inline-flex"
          >
            <Trash2 size={18} aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}
