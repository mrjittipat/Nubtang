import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { Check, ImagePlus, Images, Lock, LoaderCircle, ScanLine } from 'lucide-react'
import { db } from '../db/db'
import { useUserId } from '../auth/AuthContext'
import { useCategories, useWallets } from '../db/hooks'
import { findSlipRef } from '../db/repo'
import { classifyImage, forceScan, type SlipScan } from '../lib/slipPipeline'
import { SlipEditor, draftFromScan, draftToTx, type SlipDraft } from '../components/SlipEditor'
import { Button, Card, Mascot, Segmented, Sheet, TopBar } from '../components/ui'
import { useToast } from '../components/Toast'
import { dayKey, thaiDate, thaiDayMonth, startOfDay } from '../lib/date'
import { fmt, fmtSigned, parseBaht } from '../lib/money'

interface Item {
  key: number
  file: File
  status: 'queued' | 'working' | 'done' | 'error'
  isSlip: boolean
  thumbUrl?: string
  scan?: SlipScan
  draft?: SlipDraft
  selected: boolean
  /** เคยบันทึกแล้ว (ในฐานข้อมูลหรือซ้ำกับรูปก่อนหน้าในชุดนี้) */
  saved: boolean
}

const DAY = 86400000
const CONCURRENCY = 2

export default function ScanMulti() {
  const uid = useUserId()
  const nav = useNavigate()
  const toast = useToast()
  const cats = useCategories()
  const wallets = useWallets()
  const inputRef = useRef<HTMLInputElement>(null)

  const [from, setFrom] = useState(() => dayKey(Date.now() - 30 * DAY))
  const [to, setTo] = useState(() => dayKey(Date.now()))
  const [rangeOpen, setRangeOpen] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const [skipped, setSkipped] = useState(0)
  const [startedAt, setStartedAt] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [tab, setTab] = useState<'slip' | 'other'>('slip')
  const [editKey, setEditKey] = useState<number | null>(null)
  const [menuKey, setMenuKey] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  // ---- จัดการ object URL: revoke ให้หมดเมื่อออกจากหน้า ----
  const urls = useRef(new Set<string>())
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const set = urls.current
    return () => {
      alive.current = false
      for (const u of set) URL.revokeObjectURL(u)
      set.clear()
    }
  }, [])
  const makeUrl = (b: Blob) => {
    const u = URL.createObjectURL(b)
    urls.current.add(u)
    return u
  }

  const patch = useCallback((key: number, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x))), [])

  // ใช้ ref เก็บรายการ เพื่อให้คิวทำงานต่อเนื่องได้
  const itemsRef = useRef<Item[]>([])
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  const seenRefs = useRef(new Set<string>())

  async function finishScan(scan: SlipScan, file: File) {
    const draft = draftFromScan(scan, cats, wallets, file.lastModified)
    let saved = false
    if (draft.slipRef) {
      saved = !!(await findSlipRef(uid, draft.slipRef)) || seenRefs.current.has(draft.slipRef)
      seenRefs.current.add(draft.slipRef)
    }
    return { draft, saved }
  }

  async function runQueue(list: Item[]) {
    let next = 0
    const worker = async (slot: number) => {
      while (alive.current && next < list.length) {
        const it = list[next++]
        patch(it.key, { status: 'working' })
        try {
          const r = await classifyImage(it.file, slot)
          if (!alive.current) return
          const thumbUrl = r.thumb ? makeUrl(r.thumb) : undefined
          if (r.isSlip && r.scan) {
            const { draft, saved } = await finishScan(r.scan, it.file)
            patch(it.key, { status: 'done', isSlip: true, scan: r.scan, draft, thumbUrl, saved, selected: !saved && (parseBaht(draft.amount) ?? 0) > 0 })
          } else patch(it.key, { status: r.error ? 'error' : 'done', isSlip: false, thumbUrl })
        } catch (err) {
          console.error(err)
          patch(it.key, { status: 'error', isSlip: false })
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)))
    if (alive.current) setElapsed(Date.now() - startedAtRef.current)
  }
  const startedAtRef = useRef(0)

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return
    const a = startOfDay(new Date(from).getTime())
    const b = startOfDay(new Date(to).getTime()) + DAY
    const inRange = files.filter((f) => !f.lastModified || (f.lastModified >= a && f.lastModified < b))
    setSkipped(files.length - inRange.length)
    for (const u of urls.current) URL.revokeObjectURL(u)
    urls.current.clear()
    seenRefs.current.clear()
    const list: Item[] = inRange.map((file, i) => ({ key: Date.now() + i, file, status: 'queued', isSlip: false, selected: false, saved: false }))
    setItems(list)
    setTab('slip')
    startedAtRef.current = Date.now()
    setStartedAt(startedAtRef.current)
    setElapsed(0)
    if (!list.length) {
      toast.show('ไม่มีรูปในช่วงวันที่ที่เลือก ลองเปลี่ยนช่วงดูนะ')
      return
    }
    void runQueue(list)
  }

  async function moveToSlip(key: number) {
    setMenuKey(null)
    const it = itemsRef.current.find((x) => x.key === key)
    if (!it) return
    patch(key, { status: 'working' })
    toast.show('กำลังอ่านรูปนี้ใหม่เป็นสลิป…')
    try {
      const scan = await forceScan(it.file)
      const { draft, saved } = await finishScan(scan, it.file)
      patch(key, { status: 'done', isSlip: true, scan, draft, saved, selected: !saved })
      setTab('slip')
    } catch {
      patch(key, { status: 'done' })
      toast.show('อ่านรูปนี้ไม่สำเร็จ', { tone: 'error' })
    }
  }

  const done = items.filter((x) => x.status === 'done' || x.status === 'error').length
  const running = items.length > 0 && done < items.length
  const slips = items.filter((x) => x.isSlip)
  const others = items.filter((x) => !x.isSlip && (x.status === 'done' || x.status === 'error'))
  const chosen = slips.filter((x) => x.selected && x.draft)
  const totals = useMemo(() => {
    let exp = 0
    let inc = 0
    for (const x of chosen) {
      const a = parseBaht(x.draft!.amount) ?? 0
      if (x.draft!.kind === 'income') inc += a
      else exp += a
    }
    return { exp, inc }
  }, [chosen])

  async function saveAll() {
    const txs = chosen.map((x) => draftToTx(x.draft!, uid)).filter((t) => t != null)
    if (!txs.length) {
      toast.show('ยังไม่ได้เลือกสลิปที่มียอดเงิน', { tone: 'error' })
      return
    }
    setSaving(true)
    try {
      // บันทึกทั้งหมดใน Dexie transaction เดียว
      await db.transaction('rw', db.transactions, async () => {
        await db.transactions.bulkAdd(txs)
      })
      const savedKeys = new Set(chosen.map((x) => x.key))
      setItems((xs) => xs.map((x) => (savedKeys.has(x.key) ? { ...x, saved: true, selected: false } : x)))
      toast.show(`บันทึก ${txs.length} รายการแล้ว`, { actionLabel: 'ไปหน้าหลัก', onAction: () => nav('/') })
    } catch {
      toast.show('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง', { tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const editing = items.find((x) => x.key === editKey)
  const catName = (id?: number) => cats.find((c) => c.id === id)?.name ?? 'ไม่ระบุหมวด'

  // กดค้าง
  const press = useRef<number | null>(null)
  const startPress = (key: number) => {
    press.current = window.setTimeout(() => setMenuKey(key), 500)
  }
  const endPress = () => {
    if (press.current) clearTimeout(press.current)
    press.current = null
  }

  const rangeText = `${thaiDayMonth(new Date(from))} – ${thaiDate(new Date(to))}`

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar title="สแกนหลายใบ" width="medium" />
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={onPick} aria-label="เลือกรูปหลายรูปจากคลังภาพ" />

      <div className={`mx-auto w-full max-w-[860px] flex-1 px-4 md:px-6 ${slips.length ? 'pb-[calc(150px+env(safe-area-inset-bottom))]' : 'pb-8'}`}>
        {items.length === 0 ? (
          <>
            <Card className="p-5 text-center">
              <Mascot size={88} className="mx-auto" />
              <p className="mt-3 font-head text-lg font-semibold">เลือกรูปสลิปทีละหลายรูป</p>
              <p className="mt-1 text-[15px] text-muted">น้องกระรอกจะคัดเฉพาะรูปที่เป็นสลิป แล้วอ่านยอดให้ทั้งหมด</p>
              <Button className="mt-5 w-full" onClick={() => inputRef.current?.click()}>
                <ImagePlus size={22} aria-hidden /> เลือกรูปจากคลังภาพ
              </Button>
            </Card>
            <Card className="mt-4 p-4">
              <p className="font-head font-semibold">ช่วงวันที่ของรูป</p>
              <p className="text-sm text-muted">ใช้วันที่ของไฟล์ (lastModified) กรองรูปก่อนสแกน</p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  ตั้งแต่
                  <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-line bg-card px-3" />
                </label>
                <label className="text-sm">
                  ถึง
                  <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-line bg-card px-3" />
                </label>
              </div>
            </Card>
            <p className="mt-4 flex items-center justify-center gap-2 text-[14px] text-muted">
              <Lock size={16} aria-hidden /> แยกรูปบนเครื่องคุณ ไม่มีการอัปโหลด
            </p>
          </>
        ) : (
          <>
            <Card className="p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-income-soft text-income">
                  {running ? <LoaderCircle size={22} className="animate-spin" aria-hidden /> : <Images size={22} aria-hidden />}
                </span>
                <div className="min-w-0 flex-1" aria-live="polite">
                  <p className="font-head text-[17px] font-semibold">{running ? `สแกนแล้ว ${done}/${items.length} รูป` : `สแกนครบ ${items.length} รูป`}</p>
                  <p className="text-[13px] leading-snug text-muted">
                    {rangeText}
                    {!running && startedAt > 0 && ` · ใช้เวลา ${Math.max(1, Math.round(elapsed / 1000))} วินาที`}
                    {skipped > 0 && ` · ข้าม ${skipped} รูปนอกช่วง`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => setRangeOpen(true)}
                  className="min-h-[44px] shrink-0 rounded-full border-2 border-line px-3 font-head text-[14px] font-medium disabled:opacity-50"
                >
                  เปลี่ยนช่วง
                </button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand">
                <div className="h-full rounded-full bg-income transition-[width]" style={{ width: `${(done / items.length) * 100}%` }} />
              </div>
              <p className="mt-2 flex items-center gap-2 text-[13px] text-muted">
                <Lock size={14} aria-hidden /> แยกรูปบนเครื่องคุณ ไม่มีการอัปโหลด
              </p>
            </Card>

            <Segmented
              className="mt-4"
              label="ผลการคัดแยก"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'slip', label: <>สลิป <span className="font-normal opacity-80">{slips.length}</span></> },
                { value: 'other', label: <>ภาพทั่วไป <span className="font-normal opacity-80">{others.length}</span></> },
              ]}
            />

            {tab === 'slip' ? (
              <>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-[15px] text-muted">เลือกแล้ว {chosen.length} ใบ</span>
                  <button
                    type="button"
                    onClick={() => setItems((xs) => xs.map((x) => (x.isSlip ? { ...x, selected: !x.saved && !!x.draft } : x)))}
                    className="min-h-[44px] font-head font-medium text-income"
                  >
                    เลือกที่ยังไม่บันทึกทั้งหมด
                  </button>
                </div>
                {slips.length === 0 && !running && (
                  <Card className="mt-2">
                    <div className="flex flex-col items-center p-6 text-center">
                      <Mascot size={72} />
                      <p className="mt-2 font-head font-semibold">ไม่เจอสลิปเลย</p>
                      <p className="text-sm text-muted">ถ้ามีรูปที่เป็นสลิปจริง กดค้างที่รูปในแท็บภาพทั่วไปเพื่อย้ายมาได้</p>
                    </div>
                  </Card>
                )}
                {slips.length > 0 && (
                  <Card className="mt-2 px-3">
                    {slips.map((x) => {
                      const d = x.draft
                      const amt = d ? parseBaht(d.amount) ?? 0 : 0
                      return (
                        <div key={x.key} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                          <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                            <input
                              type="checkbox"
                              className="peer sr-only"
                              checked={x.selected}
                              disabled={!d}
                              onChange={(e) => patch(x.key, { selected: e.target.checked })}
                              aria-label={`เลือก ${d?.recipient || 'สลิป'}`}
                            />
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-rust ${
                                x.selected ? 'border-choco bg-choco text-coin' : 'border-[#C9A882] bg-card'
                              }`}
                            >
                              {x.selected && <Check size={18} strokeWidth={3} aria-hidden />}
                            </span>
                          </label>
                          <button type="button" onClick={() => d && setEditKey(x.key)} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left">
                            {x.thumbUrl ? (
                              <img src={x.thumbUrl} alt="" className="h-14 w-11 shrink-0 rounded-lg border border-line object-cover" />
                            ) : (
                              <span className="flex h-14 w-11 shrink-0 items-center justify-center rounded-lg bg-sand">
                                <ScanLine size={18} aria-hidden />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-head text-[16px] font-medium">{x.status === 'working' ? 'กำลังอ่าน…' : d?.recipient || 'ไม่ทราบผู้รับ'}</span>
                              <span className="block truncate text-[13px] text-muted">{d ? `${thaiDayMonth(d.date)} · ${d.kind === 'income' ? 'รายรับ' : catName(d.categoryId)}` : ''}</span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <span className={`font-head text-[16px] font-semibold tabular ${x.saved ? 'text-muted' : d?.kind === 'income' ? 'text-income' : 'text-expense'}`}>
                                {amt > 0 ? fmtSigned(amt, d?.kind === 'income') : 'ไม่ทราบยอด'}
                              </span>
                              {x.saved && <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium">บันทึกแล้ว</span>}
                            </span>
                          </button>
                        </div>
                      )
                    })}
                  </Card>
                )}
              </>
            ) : (
              <>
                <p className="mt-4 mb-2 text-[14px] text-muted">กดค้างที่รูปเพื่อย้ายไปเป็นสลิป</p>
                <div className="grid grid-cols-3 gap-2 md:grid-cols-5 lg:grid-cols-6">
                  {others.map((x) => (
                    <button
                      key={x.key}
                      type="button"
                      aria-label={`รูป ${x.file.name} กดค้างเพื่อย้ายไปเป็นสลิป`}
                      onPointerDown={() => startPress(x.key)}
                      onPointerUp={endPress}
                      onPointerLeave={endPress}
                      onPointerCancel={endPress}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        setMenuKey(x.key)
                      }}
                      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setMenuKey(x.key)}
                      className="aspect-square overflow-hidden rounded-xl bg-sand select-none [-webkit-touch-callout:none]"
                    >
                      {x.thumbUrl ? <img src={x.thumbUrl} alt="" draggable={false} className="h-full w-full object-cover" /> : <span className="text-xs text-muted">เปิดรูปไม่ได้</span>}
                    </button>
                  ))}
                </div>
                {others.length === 0 && <p className="py-8 text-center text-muted">ไม่มีภาพทั่วไป</p>}
              </>
            )}
            {!running && (
              <Button variant="secondary" className="mt-5 w-full" onClick={() => inputRef.current?.click()}>
                <ImagePlus size={20} aria-hidden /> เลือกรูปชุดใหม่
              </Button>
            )}
          </>
        )}
      </div>

      {slips.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream/95 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-md lg:left-64">
          <div className="mx-auto w-full max-w-[860px] px-4 md:px-6">
          <div className="flex justify-between text-[15px]">
            <span>
              รายจ่าย <b className="font-head text-expense">{fmt(totals.exp)}</b>
            </span>
            <span>
              รายรับ <b className="font-head text-income">{fmt(totals.inc)}</b>
            </span>
          </div>
          <Button variant="dark" className="mt-2 w-full" disabled={!chosen.length || saving} onClick={saveAll}>
            {saving ? 'กำลังบันทึก…' : `บันทึก ${chosen.length} รายการ`}
          </Button>
          </div>
        </div>
      )}

      <Sheet open={!!editing?.draft} onClose={() => setEditKey(null)} title="แก้ข้อมูลสลิป">
        {editing?.draft && (
          <>
            {editing.thumbUrl && <img src={editing.thumbUrl} alt="รูปสลิป" className="mx-auto mb-3 max-h-40 rounded-lg" />}
            <SlipEditor draft={editing.draft} onChange={(d) => patch(editing.key, { draft: d })} cats={cats} wallets={wallets} sure={editing.scan?.amountSure} />
            <Button variant="dark" className="mt-4 w-full" onClick={() => setEditKey(null)}>
              เสร็จแล้ว
            </Button>
          </>
        )}
      </Sheet>

      <Sheet open={menuKey != null} onClose={() => setMenuKey(null)} title="จัดการรูปนี้">
        <Button variant="dark" className="w-full" onClick={() => menuKey != null && moveToSlip(menuKey)}>
          <ScanLine size={20} aria-hidden /> ย้ายไปเป็นสลิป
        </Button>
      </Sheet>

      <Sheet open={rangeOpen} onClose={() => setRangeOpen(false)} title="เปลี่ยนช่วงวันที่">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm">
            ตั้งแต่
            <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-line bg-card px-3" />
          </label>
          <label className="text-sm">
            ถึง
            <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-line bg-card px-3" />
          </label>
        </div>
        <Button
          className="mt-5 w-full"
          onClick={() => {
            setRangeOpen(false)
            inputRef.current?.click()
          }}
        >
          เลือกรูปใหม่ในช่วงนี้
        </Button>
      </Sheet>
    </div>
  )
}
