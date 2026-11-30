import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Delete, ScanLine, Trash2 } from 'lucide-react'
import { db } from '../db/db'
import { useUserId } from '../auth/AuthContext'
import { useCategories, useWallets } from '../db/hooks'
import { defaultWalletId } from '../db/useTxActions'
import { Icon } from '../components/Icon'
import { BackButton, Button, IconButton, Segmented, Sheet } from '../components/ui'
import { useToast } from '../components/Toast'
import { parseBaht, satangToBahtString } from '../lib/money'
import { playSound } from '../lib/celebrate'
import { hhmm, relativeDayLabel, toLocalInput } from '../lib/date'
import type { Transaction } from '../db/types'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const

/** กดแป้นตัวเลข: ทศนิยมไม่เกิน 2 ตำแหน่ง จำนวนเต็มไม่เกิน 9 หลัก */
export function pressKey(cur: string, key: string): string {
  if (key === 'del') return cur.length <= 1 ? '0' : cur.slice(0, -1)
  if (key === '.') return cur.includes('.') ? cur : cur + '.'
  const [w, f] = cur.split('.')
  if (f !== undefined) return f.length >= 2 ? cur : cur + key
  if (w.length >= 9) return cur
  return w === '0' ? key : cur + key
}

export default function Add() {
  const uid = useUserId()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const editId = params.get('id') ? Number(params.get('id')) : null
  const cats = useCategories()
  const wallets = useWallets()

  const [kind, setKind] = useState<'expense' | 'income'>(params.get('kind') === 'income' ? 'income' : 'expense')
  const [amount, setAmount] = useState('0')
  const [categoryId, setCategoryId] = useState<number | undefined>()
  const [walletId, setWalletId] = useState<number | undefined>()
  const [date, setDate] = useState(() => Date.now())
  const [note, setNote] = useState('')
  const [sheet, setSheet] = useState(false)
  const [original, setOriginal] = useState<Transaction | null>(null)
  const [busy, setBusy] = useState(false)

  // โหลดรายการที่จะแก้
  useEffect(() => {
    if (editId == null) return
    db.transactions.get(editId).then((t) => {
      if (!t || t.userId !== uid || t.kind === 'transfer') return
      setOriginal(t)
      setKind(t.kind)
      setAmount(satangToBahtString(t.amount, 'auto').replace(/,/g, ''))
      setCategoryId(t.categoryId)
      setWalletId(t.walletId)
      setDate(t.date)
      setNote(t.note)
    })
  }, [editId, uid])

  const kindCats = useMemo(() => cats.filter((c) => c.kind === kind), [cats, kind])
  const selectedCat = kindCats.find((c) => c.id === categoryId) ?? kindCats[0]
  const wid = walletId ?? defaultWalletId(wallets, kind)
  const wallet = wallets.find((w) => w.id === wid)
  const satang = parseBaht(amount) ?? 0

  // แป้นพิมพ์คอม
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (sheet || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return
      if (/^[0-9.]$/.test(e.key)) setAmount((a) => pressKey(a, e.key))
      else if (e.key === 'Backspace') setAmount((a) => pressKey(a, 'del'))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  async function save() {
    if (satang <= 0) {
      toast.show('ใส่จำนวนเงินก่อนนะ', { tone: 'error' })
      return
    }
    if (wid == null) {
      toast.show('ยังไม่มีกระเป๋าเงิน เพิ่มที่หน้า "ฉัน" ก่อนนะ', { tone: 'error' })
      return
    }
    setBusy(true)
    const data: Transaction = {
      ...(original ?? { source: 'manual' as const }),
      userId: uid,
      kind,
      amount: satang,
      walletId: wid,
      categoryId: selectedCat?.id,
      note: note.trim(),
      date,
    }
    if (original) await db.transactions.put({ ...data, id: original.id })
    else await db.transactions.add(data)
    playSound('coin')
    toast.show(original ? 'แก้ไขรายการแล้ว' : `บันทึกแล้ว · ${selectedCat?.name ?? ''}`)
    if (window.history.length > 1) nav(-1)
    else nav('/')
  }

  async function del() {
    if (!original) return
    await db.transactions.delete(original.id!)
    toast.show('ลบรายการแล้ว', { actionLabel: 'เลิกทำ', onAction: () => void db.transactions.put(original) })
    nav(-1)
  }

  const display = satangToBahtString(satang, amount.includes('.') ? 'always' : 'auto')
  const shownAmount = amount.includes('.') ? (() => {
    const [, f] = amount.split('.')
    const [w] = display.split('.')
    return `${w}.${f}`
  })() : display

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[520px] flex-col px-4 pt-[calc(8px+env(safe-area-inset-top))] pb-[calc(10px+env(safe-area-inset-bottom))] md:my-auto md:h-[min(100dvh,880px)] md:py-6 lg:h-auto lg:max-h-[calc(100dvh-32px)] lg:max-w-[820px] lg:rounded-[30px] lg:border lg:border-line/75 lg:bg-card lg:p-7 lg:shadow-[0_18px_48px_rgba(74,37,17,0.08)]">
      <header className="flex items-center justify-between lg:mb-4">
        <BackButton icon="close" label="ปิด" />
        <h1 className="font-head text-xl font-semibold whitespace-nowrap lg:text-2xl">{original ? 'แก้ไขรายการ' : 'เพิ่มรายการ'}</h1>
        <div className="w-12">
          {original && (
            <IconButton label="ลบรายการนี้" onClick={del} className="text-expense">
              <Trash2 size={20} aria-hidden />
            </IconButton>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-6">
        <div className="flex flex-col">
          <Segmented
            className="mt-1 lg:mt-0"
            label="ประเภทรายการ"
            value={kind}
            onChange={(k) => {
              setKind(k)
              setCategoryId(undefined)
              if (!original) setWalletId(undefined)
            }}
            options={[
              { value: 'expense', label: 'รายจ่าย' },
              { value: 'income', label: 'รายรับ' },
            ]}
          />

          <div className="mt-1 text-center lg:mt-3">
            <p
              aria-live="polite"
              className={`font-head text-[clamp(36px,7dvh,52px)] leading-tight font-bold tabular ${kind === 'expense' ? 'text-expense' : 'text-income'}`}
            >
              {kind === 'expense' ? '−' : '+'}฿{shownAmount}
            </p>
            <button type="button" onClick={() => setSheet(true)} className="min-h-[36px] px-2 text-[15px] text-muted underline decoration-line underline-offset-4">
              {relativeDayLabel(date)} {hhmm(date)} · {wallet?.name ?? 'เลือกกระเป๋า'}
            </button>
          </div>

          <div className="mt-2 flex items-center gap-2 rounded-[20px] bg-card p-1.5 pl-4 lg:mt-3 lg:border lg:border-line lg:bg-cream">
            <label htmlFor="note" className="sr-only">
              บันทึกช่วยจำ
            </label>
            <input
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="บันทึกช่วยจำ (ไม่บังคับ)"
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#86694F]"
            />
            <Link to="/scan" className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-squirrel-soft px-3 font-head text-[15px] font-medium whitespace-nowrap">
              <ScanLine size={18} aria-hidden /> สแกนสลิป
            </Link>
          </div>

          <div role="radiogroup" aria-label="หมวด" className="mt-1.5 grid grid-cols-4 gap-x-2 gap-y-0.5 lg:mt-4 lg:gap-y-2">
            {kindCats.map((c) => {
              const active = c.id === selectedCat?.id
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCategoryId(c.id)}
                  className="flex min-h-[44px] flex-col items-center gap-1 py-0.5"
                >
                  <span
                    className={`flex h-[clamp(38px,6.2dvh,56px)] w-[clamp(38px,6.2dvh,56px)] items-center justify-center rounded-[18px] ${
                      active ? 'bg-choco text-coin' : 'bg-card text-choco lg:bg-cream'
                    }`}
                  >
                    <Icon name={c.icon} size={22} />
                  </span>
                  <span className="w-full truncate text-center text-[13px] leading-tight">{c.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-2 flex min-h-0 flex-1 flex-col lg:mt-0">
          <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-4 gap-[clamp(6px,1.2dvh,8px)] lg:gap-2.5" aria-label="แป้นตัวเลข">
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                aria-label={k === 'del' ? 'ลบตัวเลข' : k === '.' ? 'จุดทศนิยม' : k}
                onClick={() => setAmount((a) => pressKey(a, k))}
                className="flex min-h-[44px] items-center justify-center rounded-2xl bg-card font-head text-[24px] font-semibold transition active:bg-sand lg:min-h-[54px] lg:bg-cream lg:hover:bg-sand/70"
              >
                {k === 'del' ? <Delete size={24} aria-hidden /> : k}
              </button>
            ))}
          </div>

          <Button variant="dark" className="mt-2 w-full shrink-0 lg:mt-3" disabled={busy || satang <= 0} onClick={save}>
            บันทึก · {selectedCat?.name ?? ''}
          </Button>
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="วันเวลาและกระเป๋า">
        <label htmlFor="dt" className="mb-2 block font-head font-medium">
          วันเวลา
        </label>
        <input
          id="dt"
          type="datetime-local"
          value={toLocalInput(date)}
          onChange={(e) => e.target.value && setDate(new Date(e.target.value).getTime())}
          className="h-[52px] w-full rounded-2xl border border-line bg-card px-4 text-base"
        />
        <p className="mt-5 mb-2 font-head font-medium">กระเป๋า</p>
        <div role="radiogroup" aria-label="กระเป๋า" className="grid grid-cols-2 gap-2">
          {wallets.map((w) => (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={w.id === wid}
              onClick={() => setWalletId(w.id)}
              className={`min-h-[52px] rounded-2xl border-2 px-3 text-left font-medium ${w.id === wid ? 'border-choco bg-card' : 'border-transparent bg-card'}`}
            >
              {w.name}
            </button>
          ))}
        </div>
        <Button className="mt-5 w-full" variant="dark" onClick={() => setSheet(false)}>
          เสร็จแล้ว
        </Button>
      </Sheet>
    </div>
  )
}
