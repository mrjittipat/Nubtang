import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight, Eye, EyeOff, Pencil, Plus, Settings as SettingsIcon } from 'lucide-react'
import { db } from '../db/db'
import { useUserId } from '../auth/AuthContext'
import { useCategories, useCategoryMap, useTransactions, useWalletMap, useWallets } from '../db/hooks'
import { netWorth, walletBalances } from '../db/calc'
import { WALLET_STYLE } from '../db/defaults'
import { useTxActions } from '../db/useTxActions'
import { fmt, parseBaht, satangToBahtString } from '../lib/money'
import { triggerCoinBurst } from '../lib/celebrate'
import { useAnimatedSatang } from '../components/AnimatedAmount'
import { Icon } from '../components/Icon'
import { MoneyInput } from '../components/MoneyInput'
import { usePrivacy } from '../components/PrivacyContext'
import { Button, Card, EmptyState, Field, IconButton, ProgressBar, Segmented, SelectField, Sheet } from '../components/ui'
import { TxRow } from '../components/TxRow'
import { useToast } from '../components/Toast'
import type { Wallet, WalletType } from '../db/types'
import { Page } from '../components/AppShell'

const TYPES: WalletType[] = ['cash', 'bank', 'ewallet', 'credit']

export default function Wallets() {
  const uid = useUserId()
  const toast = useToast()
  const { hidden, toggle: togglePrivacy, maskCls } = usePrivacy()
  const wallets = useWallets()
  const walletMap = useWalletMap()
  const cats = useCategories()
  const catMap = useCategoryMap()
  const txs = useTransactions()
  const { edit, remove } = useTxActions()
  const installments = useLiveQuery(() => db.installments.where('userId').equals(uid).toArray(), [uid]) ?? []

  const balances = useMemo(() => walletBalances(wallets, txs), [wallets, txs])
  const net = useMemo(() => netWorth(wallets, txs), [wallets, txs])
  const animatedNet = useAnimatedSatang(net)
  const [selected, setSelected] = useState<number | null>(null)
  const sel = wallets.find((w) => w.id === selected) ?? wallets.find((w) => w.type === 'bank') ?? wallets[0]
  const selTxs = useMemo(() => (sel ? txs.filter((t) => t.walletId === sel.id || t.toWalletId === sel.id).slice(0, 30) : []), [txs, sel])

  // ---- โอน ----
  const [transferOpen, setTransferOpen] = useState(false)
  const [from, setFrom] = useState<number | undefined>()
  const [to, setTo] = useState<number | undefined>()
  const [amt, setAmt] = useState('')
  const [tNote, setTNote] = useState('')
  function openTransfer() {
    if (wallets.length < 2) {
      toast.show('ต้องมีกระเป๋าอย่างน้อย 2 ใบก่อนนะ', { tone: 'error' })
      return
    }
    const f = wallets.find((w) => w.type === 'bank') ?? wallets[0]
    setFrom(f.id)
    setTo(wallets.find((w) => w.id !== f.id && w.type === 'cash')?.id ?? wallets.find((w) => w.id !== f.id)?.id)
    setAmt('')
    setTNote('')
    setTransferOpen(true)
  }
  async function doTransfer() {
    const amount = parseBaht(amt) ?? 0
    if (from == null || to == null || from === to) {
      toast.show('เลือกกระเป๋าต้นทางและปลายทางให้ต่างกันนะ', { tone: 'error' })
      return
    }
    if (amount <= 0) {
      toast.show('ใส่จำนวนเงินก่อนนะ', { tone: 'error' })
      return
    }
    await db.transactions.add({
      userId: uid,
      kind: 'transfer',
      amount,
      walletId: from,
      toWalletId: to,
      note: tNote.trim() || `โอนไป${walletMap.get(to)?.name ?? ''}`,
      date: Date.now(),
      source: 'manual',
    })
    setTransferOpen(false)
    toast.show(`โอน ${fmt(amount)} แล้ว ไม่นับเป็นรายรับหรือรายจ่าย`)
  }

  // ---- เพิ่ม/แก้กระเป๋า ----
  const [wEdit, setWEdit] = useState<Partial<Wallet> | null>(null)
  const [wOpening, setWOpening] = useState('')
  const [wLimit, setWLimit] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  function openWallet(w?: Wallet) {
    setWEdit(w ?? { name: '', type: 'cash', statementDay: 25, dueDay: 10 })
    setWOpening(w ? satangToBahtString(Math.abs(w.openingBalance), 'auto').replace(/,/g, '') : '')
    setWLimit(w?.creditLimit ? satangToBahtString(w.creditLimit, 'auto').replace(/,/g, '') : '')
    setConfirmDel(false)
  }
  async function saveWallet() {
    if (!wEdit) return
    const type = (wEdit.type ?? 'cash') as WalletType
    const name = wEdit.name?.trim() || WALLET_STYLE[type].label
    const opening = parseBaht(wOpening || '0') ?? 0
    const data: Wallet = {
      userId: uid,
      name,
      type,
      // บัตรเครดิต: ยอดเริ่มต้นคือหนี้ จึงเก็บเป็นค่าติดลบ
      openingBalance: type === 'credit' ? -Math.abs(opening) : opening,
      color: WALLET_STYLE[type].fg,
      ...(type === 'credit'
        ? { creditLimit: parseBaht(wLimit || '0') ?? 0, statementDay: Number(wEdit.statementDay) || 25, dueDay: Number(wEdit.dueDay) || 10 }
        : {}),
    }
    if (wEdit.id) await db.wallets.put({ ...data, id: wEdit.id })
    else setSelected((await db.wallets.add(data)) as number)
    setWEdit(null)
    toast.show(wEdit.id ? 'แก้ไขกระเป๋าแล้ว' : 'เพิ่มกระเป๋าแล้ว')
  }
  async function deleteWallet() {
    if (!wEdit?.id) return
    const id = wEdit.id
    await db.transaction('rw', db.wallets, db.transactions, db.installments, async () => {
      await db.transactions.where('walletId').equals(id).delete()
      await db.transactions.filter((t) => t.toWalletId === id).delete()
      await db.installments.filter((i) => i.walletId === id).delete()
      await db.wallets.delete(id)
    })
    setWEdit(null)
    setSelected(null)
    toast.show('ลบกระเป๋าแล้ว')
  }
  const wTxCount = wEdit?.id ? txs.filter((t) => t.walletId === wEdit.id || t.toWalletId === wEdit.id).length : 0

  // ---- เพิ่ม/ลบเงินในกระเป๋า ----
  const [adjOpen, setAdjOpen] = useState(false)
  const [adjKind, setAdjKind] = useState<'income' | 'expense'>('income')
  const [adjAmt, setAdjAmt] = useState('')
  const [adjNote, setAdjNote] = useState('')
  const [adjCatId, setAdjCatId] = useState<number | undefined>()
  const adjCats = cats.filter((c) => c.kind === adjKind)
  const effectiveAdjCatId = adjCats.some((c) => c.id === adjCatId) ? adjCatId : adjCats[0]?.id

  function openAdjust(kind: 'income' | 'expense') {
    if (!sel) return
    setAdjKind(kind)
    setAdjAmt('')
    setAdjNote('')
    setAdjCatId(cats.find((c) => c.kind === kind)?.id)
    setAdjOpen(true)
  }

  async function saveAdjust() {
    if (!sel?.id) return
    const amount = parseBaht(adjAmt) ?? 0
    if (amount <= 0) {
      toast.show('ใส่จำนวนเงินก่อนนะ', { tone: 'error' })
      return
    }
    if (!adjNote.trim()) {
      toast.show(adjKind === 'income' ? 'ระบุด้วยนะว่าเงินนี้ได้มาจากไหน' : 'ระบุรายการที่ใช้เงินด้วยนะ', { tone: 'error' })
      return
    }
    const txId = (await db.transactions.add({
      userId: uid,
      kind: adjKind,
      amount,
      walletId: sel.id,
      categoryId: effectiveAdjCatId,
      note: adjNote.trim(),
      date: Date.now(),
      source: 'manual',
    })) as number
    setAdjOpen(false)
    if (adjKind === 'income') triggerCoinBurst('normal')
    toast.show(
      adjKind === 'income'
        ? `เพิ่มเงิน ${fmt(amount)} เข้า ${sel.name} แล้ว (${adjNote.trim()})`
        : `ลบเงิน ${fmt(amount)} จาก ${sel.name} แล้ว (${adjNote.trim()})`,
      {
        actionLabel: 'เลิกทำ',
        onAction: () => void db.transactions.delete(txId),
      },
    )
  }

  return (
    <Page className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-head text-[26px] font-bold whitespace-nowrap lg:text-[28px]">กระเป๋าเงิน</h1>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/settings"
            aria-label="ตั้งค่า"
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-line/70 bg-card text-choco shadow-[0_2px_8px_rgba(74,37,17,0.04)] transition active:scale-95 lg:hidden"
          >
            <SettingsIcon size={20} aria-hidden />
          </Link>
          <span className="lg:hidden">
            <IconButton label="เพิ่มกระเป๋า" onClick={() => openWallet()} className="h-11 w-11">
              <Plus size={22} aria-hidden />
            </IconButton>
          </span>
          <span className="hidden lg:inline-flex">
            <Button variant="primary" className="min-h-[44px] px-4 text-[15px]" onClick={() => openWallet()}>
              <Plus size={18} aria-hidden /> เพิ่มกระเป๋า
            </Button>
          </span>
        </div>
      </header>

      <section className="hero-choco mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[28px] p-5 text-white sm:flex-nowrap lg:p-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-[13px] whitespace-nowrap text-white/75 sm:text-[15px]">เงินทั้งหมดสุทธิ (หักหนี้บัตรแล้ว)</p>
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
            <p className={`mt-1 truncate font-head text-[clamp(28px,7.5vw,38px)] leading-tight font-bold tabular ${maskCls}`}>{fmt(animatedNet)}</p>
          </div>
          <button
            type="button"
            onClick={openTransfer}
            className="flex min-h-[48px] shrink-0 cursor-pointer items-center gap-2 rounded-[18px] bg-gradient-to-b from-[#F8CF35] to-[#F1BC16] px-4 font-head text-[14px] font-semibold whitespace-nowrap text-choco shadow-[0_8px_20px_rgba(245,197,24,0.3)] transition hover:brightness-105 active:scale-[0.98] sm:min-h-[52px] sm:text-[15px]"
          >
            <ArrowLeftRight size={18} aria-hidden />
            โอนระหว่างกระเป๋า
          </button>
        </section>

        {wallets.length === 0 ? (
          <Card className="mt-4">
            <EmptyState title="ยังไม่มีกระเป๋าเงิน" text="เพิ่มกระเป๋าใบแรก เช่น เงินสดหรือบัญชีธนาคาร" action={<Button onClick={() => openWallet()}>เพิ่มกระเป๋า</Button>} />
          </Card>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {wallets.map((w) => {
              const st = WALLET_STYLE[w.type]
              const bal = balances.get(w.id!) ?? 0
              const active = w.id === sel?.id
              const instCount = installments.filter((i) => i.walletId === w.id).length
              return (
                <div
                  key={w.id}
                  className={`relative rounded-[24px] border-2 bg-card transition-all duration-200 ${
                    active
                      ? '-translate-y-0.5 border-choco shadow-[0_12px_28px_rgba(74,37,17,0.12)]'
                      : 'border-line/70 shadow-[0_4px_16px_rgba(74,37,17,0.04)] hover:-translate-y-0.5 hover:border-squirrel/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelected(w.id!)}
                    aria-pressed={active}
                    className="block w-full p-4 pb-3 text-left"
                    aria-label={`${w.name} ยอด ${fmt(bal)}`}
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: st.bg, color: st.fg }}>
                      <Icon name={st.icon} size={22} />
                    </span>
                    <span className="mt-3 block truncate text-[15px] sm:text-[16px]">{w.name}</span>
                    <span className={`mt-0.5 block truncate font-head text-[19px] font-bold tabular sm:text-[22px] ${bal < 0 ? 'text-expense' : ''} ${maskCls}`}>{fmt(bal)}</span>
                    {w.type === 'credit' && !!w.creditLimit && (
                      <span className="mt-2 block">
                        <ProgressBar value={(w.creditLimit + Math.min(0, bal)) / w.creditLimit} color="#2F7A4A" height={6} label="วงเงินคงเหลือ" />
                        <span className="mt-1 block text-[12px] text-muted">
                          เหลือวงเงิน {fmt(w.creditLimit + Math.min(0, bal))}
                          {w.dueDay ? ` · ครบชำระวันที่ ${w.dueDay}` : ''}
                        </span>
                      </span>
                    )}
                  </button>
                  {w.type === 'credit' && instCount > 0 && (
                    <Link to="/installments" className="flex min-h-[40px] items-center gap-0.5 px-4 pb-3 text-[13px] font-medium text-rust">
                      มีรายการผ่อน {instCount} รายการ <ChevronRight size={14} aria-hidden />
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {sel && (
          <section className="mt-6 pb-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate font-head text-[19px] font-semibold">รายการล่าสุด · {sel.name}</h2>
                <p className="text-sm text-muted">แตะกระเป๋าด้านบนเพื่อสลับ</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAdjust('income')}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-income-soft px-3.5 font-head text-[15px] font-semibold text-income transition hover:brightness-95 active:scale-[0.98]"
                >
                  <ArrowUp size={16} aria-hidden /> เพิ่มเงิน
                </button>
                <button
                  type="button"
                  onClick={() => openAdjust('expense')}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-expense-soft px-3.5 font-head text-[15px] font-semibold text-expense transition hover:brightness-95 active:scale-[0.98]"
                >
                  <ArrowDown size={16} aria-hidden /> ลบเงิน
                </button>
                <button
                  type="button"
                  onClick={() => openWallet(sel)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-3 text-[15px] text-muted transition hover:bg-sand/60 hover:text-choco"
                >
                  <Pencil size={16} aria-hidden /> แก้ไขกระเป๋า
                </button>
              </div>
            </div>
            <Card className="px-4 py-1">
              {selTxs.length === 0 && <p className="py-6 text-center text-muted">ยังไม่มีรายการในกระเป๋านี้</p>}
              {selTxs.map((t) => (
                <div key={t.id} className="border-b border-line last:border-0">
                  <TxRow
                    tx={t}
                    cat={t.categoryId != null ? catMap.get(t.categoryId) : undefined}
                    wallets={walletMap}
                    showDate
                    compact
                    surface="bg-card"
                    onTap={() => edit(t)}
                    onDelete={() => remove(t)}
                  />
                </div>
              ))}
            </Card>
          </section>
        )}

      {/* ชีตโอน */}
      <Sheet open={transferOpen} onClose={() => setTransferOpen(false)} title="โอนระหว่างกระเป๋า">
        <div className="flex flex-col gap-4">
          <SelectField label="จาก" value={from ?? ''} onChange={(v) => setFrom(Number(v))}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({fmt(balances.get(w.id!) ?? 0)})
              </option>
            ))}
          </SelectField>
          <SelectField label="ไปที่" value={to ?? ''} onChange={(v) => setTo(Number(v))}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id} disabled={w.id === from}>
                {w.name}
              </option>
            ))}
          </SelectField>
          <MoneyInput label="จำนวน" value={amt} onChange={setAmt} />
          <Field label="บันทึกช่วยจำ (ไม่บังคับ)" placeholder="เช่น ถอนเป็นเงินสด" value={tNote} onChange={(e) => setTNote(e.target.value)} />
          <p className="flex items-center gap-2 rounded-2xl bg-sand px-4 py-3 text-[15px] text-muted">
            <ArrowLeftRight size={18} aria-hidden /> ไม่นับเป็นรายรับหรือรายจ่าย
          </p>
          <Button variant="dark" onClick={doTransfer}>
            โอนเงิน
          </Button>
        </div>
      </Sheet>

      {/* ชีตกระเป๋า */}
      <Sheet open={wEdit != null} onClose={() => setWEdit(null)} title={wEdit?.id ? 'แก้ไขกระเป๋า' : 'เพิ่มกระเป๋า'}>
        {wEdit && (
          <div className="flex flex-col gap-4">
            <div>
              <p className="mb-2 font-head text-[15px] font-medium">ประเภท</p>
              <div role="radiogroup" aria-label="ประเภทกระเป๋า" className="grid grid-cols-2 gap-2">
                {TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={wEdit.type === t}
                    onClick={() => setWEdit({ ...wEdit, type: t })}
                    className={`flex min-h-[52px] items-center gap-2 rounded-2xl border-2 bg-card px-3 ${wEdit.type === t ? 'border-choco' : 'border-transparent'}`}
                  >
                    <Icon name={WALLET_STYLE[t].icon} size={20} color={WALLET_STYLE[t].fg} />
                    {WALLET_STYLE[t].label}
                  </button>
                ))}
              </div>
            </div>
            <Field label="ชื่อกระเป๋า" placeholder={WALLET_STYLE[wEdit.type ?? 'cash'].label} value={wEdit.name ?? ''} onChange={(e) => setWEdit({ ...wEdit, name: e.target.value })} />
            <MoneyInput label={wEdit.type === 'credit' ? 'ยอดค้างชำระตอนเริ่ม' : 'ยอดเงินตอนเริ่ม'} value={wOpening} onChange={setWOpening} />
            {wEdit.type === 'credit' && (
              <>
                <MoneyInput label="วงเงินบัตร" value={wLimit} onChange={setWLimit} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="วันตัดรอบ" inputMode="numeric" value={String(wEdit.statementDay ?? '')} onChange={(e) => setWEdit({ ...wEdit, statementDay: Number(e.target.value.replace(/\D/g, '').slice(0, 2)) })} />
                  <Field label="วันครบชำระ" inputMode="numeric" value={String(wEdit.dueDay ?? '')} onChange={(e) => setWEdit({ ...wEdit, dueDay: Number(e.target.value.replace(/\D/g, '').slice(0, 2)) })} />
                </div>
              </>
            )}
            <Button variant="dark" onClick={saveWallet}>
              บันทึก
            </Button>
            {wEdit.id &&
              (confirmDel ? (
                <div className="rounded-2xl bg-expense-soft p-4">
                  <p className="text-[15px] text-expense">ลบกระเป๋านี้พร้อมรายการทั้งหมด {wTxCount} รายการ? ย้อนกลับไม่ได้</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => setConfirmDel(false)}>
                      ยกเลิก
                    </Button>
                    <Button variant="danger" onClick={deleteWallet}>
                      ลบเลย
                    </Button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmDel(true)} className="min-h-[44px] text-expense">
                  ลบกระเป๋านี้
                </button>
              ))}
          </div>
        )}
      </Sheet>

      {/* ชีตเพิ่ม/ลบเงินในกระเป๋า */}
      <Sheet open={adjOpen && sel != null} onClose={() => setAdjOpen(false)} title={`${adjKind === 'income' ? 'เพิ่มเงิน' : 'ลบเงิน'} · ${sel?.name ?? ''}`}>
        {sel && (
          <div className="flex flex-col gap-4">
            <Segmented
              label="ประเภทการปรับยอด"
              value={adjKind}
              onChange={(k) => {
                setAdjKind(k)
                setAdjCatId(cats.find((c) => c.kind === k)?.id)
              }}
              options={[
                { value: 'income', label: 'เพิ่มเงินเข้า' },
                { value: 'expense', label: 'ลบเงินออก' },
              ]}
            />
            <p className="-mt-1 text-sm text-muted">
              ยอดคงเหลือใน {sel.name}: <b className="font-head text-choco">{fmt(balances.get(sel.id!) ?? 0)}</b>
            </p>
            <MoneyInput label="จำนวนเงิน (บาท)" value={adjAmt} onChange={setAdjAmt} autoFocus />
            <div className="flex gap-2">
              {[50, 100, 500, 1000].map((v) => (
                <button key={v} type="button" onClick={() => setAdjAmt(String(v))} className="min-h-[44px] flex-1 rounded-2xl bg-sand font-head text-[15px] font-medium">
                  ฿{v.toLocaleString()}
                </button>
              ))}
            </div>
            <Field
              label={adjKind === 'income' ? 'เงินนี้ได้มาจากไหน / รายการ' : 'ใช้เงินไปกับอะไร / รายการ'}
              placeholder={adjKind === 'income' ? 'เช่น เงินเดือน, ขายของ, โบนัส, แม่ให้' : 'เช่น ค่าอาหาร, ซื้อของ, ถอนใช้'}
              value={adjNote}
              onChange={(e) => setAdjNote(e.target.value)}
            />
            {adjCats.length > 0 && (
              <SelectField label="หมวดหมู่" value={effectiveAdjCatId ?? ''} onChange={(v) => setAdjCatId(Number(v))}>
                {adjCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
            )}
            <Button variant={adjKind === 'income' ? 'dark' : 'danger'} onClick={saveAdjust}>
              {adjKind === 'income' ? `เพิ่มเงินเข้า ${sel.name}` : `ลบเงินออกจาก ${sel.name}`}
            </Button>
          </div>
        )}
      </Sheet>
    </Page>
  )
}
