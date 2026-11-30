import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Download, Eye, EyeOff, Lock, LogOut, Pencil, Plus, ShieldCheck, Tag, Trash2, UserCog, Volume2, VolumeX } from 'lucide-react'
import { db } from '../db/db'
import { AuthError, useAuth, useUserId } from '../auth/AuthContext'
import { hasPin, removePin, setPin, setPinUnlocked, verifyPin } from '../auth/pin'
import { passwordStrength } from '../auth/validate'
import { useCategories, useCategoryMap, useTransactions, useWalletMap, useWallets } from '../db/hooks'
import { CHART_COLORS, softColor } from '../db/defaults'
import { clearUserData } from '../db/repo'
import { ensureUserDefaults } from '../db/seed'
import type { Category, CategoryKind } from '../db/types'
import { dayKey } from '../lib/date'
import { downloadText, toCsv } from '../lib/csv'
import { isSoundEnabled, playSound, setSoundEnabled } from '../lib/celebrate'
import { Page } from '../components/AppShell'
import { ICONS, Icon } from '../components/Icon'
import { usePrivacy } from '../components/PrivacyContext'
import { BackButton, Button, Card, Field, Mascot, PasswordField, Segmented, Sheet } from '../components/ui'
import { useToast } from '../components/Toast'

const ICON_NAMES = Object.keys(ICONS)
const COLOR_PALETTE = ['#E8862E', '#2F7A4A', '#B5531A', '#C0392B', '#4A2511', '#6C5CE7', '#0984E3', '#D4A017', ...CHART_COLORS].filter(
  (v, i, a) => a.indexOf(v) === i,
)

export default function Settings() {
  const uid = useUserId()
  const { user, updateProfile, logout } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const wallets = useWallets()
  const walletMap = useWalletMap()
  const cats = useCategories()
  const catMap = useCategoryMap()
  const txs = useTransactions()
  const { hidden: privacyHidden, toggle: togglePrivacy } = usePrivacy()
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())
  const [clearOpen, setClearOpen] = useState(false)

  // ---- แก้ไขข้อมูลบัญชี (ชื่อผู้ใช้ / อีเมล / รหัสผ่าน) ----
  const [accountOpen, setAccountOpen] = useState(false)
  const [editNickname, setEditNickname] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editCurrentPass, setEditCurrentPass] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [editConfirm, setEditConfirm] = useState('')
  const [accountError, setAccountError] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)

  function openAccountEditor() {
    setEditNickname(user?.nickname ?? '')
    setEditEmail(user?.email ?? '')
    setEditCurrentPass('')
    setEditPassword('')
    setEditConfirm('')
    setAccountError('')
    setAccountOpen(true)
  }

  async function saveAccount(e: FormEvent) {
    e.preventDefault()
    setAccountError('')
    if (editPassword && !editCurrentPass) {
      setAccountError('กรุณากรอกรหัสผ่านเดิมเพื่อยืนยันการเปลี่ยนรหัสผ่าน')
      return
    }
    if (editPassword && editPassword !== editConfirm) {
      setAccountError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน')
      return
    }
    setAccountBusy(true)
    try {
      await updateProfile({
        nickname: editNickname,
        email: editEmail,
        currentPassword: editPassword ? editCurrentPass : undefined,
        newPassword: editPassword || undefined,
      })
      setAccountOpen(false)
      toast.show(editPassword ? 'อัปเดตข้อมูลบัญชีและรหัสผ่านเรียบร้อยแล้ว' : 'อัปเดตข้อมูลบัญชีเรียบร้อยแล้ว')
    } catch (err) {
      setAccountError(err instanceof AuthError ? err.message : 'บันทึกข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setAccountBusy(false)
    }
  }

  const editPassStrength = passwordStrength(editPassword)

  function toggleSound() {
    const next = !soundOn
    setSoundEnabled(next)
    setSoundOn(next)
    if (next) playSound('coin')
  }

  // ---- จัดการหมวดหมู่ ----
  const [catManagerOpen, setCatManagerOpen] = useState(false)
  const [catTab, setCatTab] = useState<CategoryKind>('expense')
  const [catEdit, setCatEdit] = useState<Partial<Category> | null>(null)

  function openCatEditor(c?: Category) {
    setCatEdit(c ?? { name: '', kind: catTab, icon: ICON_NAMES[0], color: COLOR_PALETTE[0] })
  }

  async function saveCategory() {
    if (!catEdit) return
    const name = catEdit.name?.trim()
    if (!name) {
      toast.show('ใส่ชื่อหมวดหมู่ก่อนนะ', { tone: 'error' })
      return
    }
    const data: Category = {
      userId: uid,
      name,
      kind: (catEdit.kind ?? catTab) as CategoryKind,
      icon: catEdit.icon ?? 'Ellipsis',
      color: catEdit.color ?? COLOR_PALETTE[0],
    }
    if (catEdit.id) await db.categories.put({ ...data, id: catEdit.id })
    else await db.categories.add(data)
    setCatEdit(null)
    toast.show(catEdit.id ? 'แก้ไขหมวดหมู่แล้ว' : 'เพิ่มหมวดหมู่แล้ว')
  }

  async function deleteCategory(c: Category) {
    const sameKind = cats.filter((x) => x.kind === c.kind)
    if (sameKind.length <= 1) {
      toast.show('ต้องเหลืออย่างน้อย 1 หมวดหมู่ในแต่ละประเภทนะ', { tone: 'error' })
      return
    }
    await db.transaction('rw', db.categories, db.budgets, async () => {
      await db.categories.delete(c.id!)
      await db.budgets.filter((b) => b.categoryId === c.id).delete()
    })
    setCatEdit(null)
    toast.show(`ลบหมวดหมู่ "${c.name}" แล้ว`)
  }

  // ---- รหัส PIN ล็อกแอป ----
  const [pinEnabled, setPinEnabled] = useState(() => hasPin(uid))
  const [pinSheet, setPinSheet] = useState<'set' | 'remove' | null>(null)
  const [oldPin, setOldPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')

  function openPinSet() {
    setOldPin('')
    setNewPin('')
    setConfirmPin('')
    setPinSheet('set')
  }

  function openPinRemove() {
    setOldPin('')
    setPinSheet('remove')
  }

  async function savePin() {
    if (pinEnabled && !(await verifyPin(uid, oldPin))) {
      toast.show('รหัส PIN เดิมไม่ถูกต้อง', { tone: 'error' })
      return
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      toast.show('กรุณาตั้งรหัส PIN เป็นตัวเลข 4–6 หลัก', { tone: 'error' })
      return
    }
    if (newPin !== confirmPin) {
      toast.show('รหัส PIN ยืนยันไม่ตรงกัน', { tone: 'error' })
      return
    }
    await setPin(uid, newPin)
    setPinEnabled(true)
    setPinSheet(null)
    toast.show(pinEnabled ? 'เปลี่ยนรหัส PIN เรียบร้อยแล้ว' : 'เปิดใช้งานล็อกด้วยรหัส PIN แล้ว')
  }

  async function confirmRemovePin() {
    if (!(await verifyPin(uid, oldPin))) {
      toast.show('รหัส PIN ไม่ถูกต้อง', { tone: 'error' })
      return
    }
    removePin(uid)
    setPinEnabled(false)
    setPinSheet(null)
    toast.show('ปิดการล็อกด้วยรหัส PIN แล้ว')
  }

  function lockNow() {
    setPinUnlocked(uid, false)
    window.dispatchEvent(new Event('nubtung:lock'))
  }

  function exportCsv() {
    if (!txs.length) {
      toast.show('ยังไม่มีรายการให้ส่งออก')
      return
    }
    downloadText(`nubtung-${dayKey(Date.now())}.csv`, toCsv(txs, catMap, walletMap))
    toast.show(`ส่งออก ${txs.length} รายการแล้ว`)
  }

  async function clearAll() {
    await clearUserData(uid)
    await ensureUserDefaults(uid)
    setClearOpen(false)
    toast.show('ล้างข้อมูลเรียบร้อย เริ่มนับใหม่ได้เลย')
  }

  const visibleCats = cats.filter((c) => c.kind === catTab)

  return (
    <Page width="medium" className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <header className="flex items-center gap-3">
        <div className="lg:hidden">
          <BackButton to="/wallets" label="กลับหน้ากระเป๋าเงิน" />
        </div>
        <h1 className="font-head text-[26px] font-bold whitespace-nowrap lg:text-[28px]">ตั้งค่า</h1>
      </header>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="hero-choco rounded-[28px] p-5 text-white sm:p-6">
          <div className="flex items-center gap-4">
            <span className="rounded-full ring-2 ring-coin/60">
              <Mascot size={62} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-head text-[22px] font-bold">{user?.nickname}</p>
              <p className="truncate text-sm text-white/75">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={openAccountEditor}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/12 px-3 font-head text-xs font-semibold whitespace-nowrap text-coin backdrop-blur-sm transition hover:bg-white/20"
            >
              <Pencil size={14} aria-hidden />
              <span>แก้ไข</span>
            </button>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-3.5 backdrop-blur-sm">
              <p className="text-xs text-white/75">กระเป๋าเงิน</p>
              <p className="mt-0.5 font-head text-[24px] font-bold tabular">{wallets.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-3.5 backdrop-blur-sm">
              <p className="text-xs text-white/75">รายการทั้งหมด</p>
              <p className="mt-0.5 font-head text-[24px] font-bold tabular">{txs.length}</p>
            </div>
          </div>
          <p className="mt-4 rounded-2xl border border-white/10 bg-white/8 px-3.5 py-2.5 text-xs leading-relaxed text-white/80">
            ข้อมูลการเงินทั้งหมดถูกจัดเก็บไว้ในเครื่องนี้เท่านั้น (IndexedDB) ไม่มีการส่งออกไปยังเซิร์ฟเวอร์ภายนอก
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <Card className="overflow-hidden">
            <button
              type="button"
              onClick={openAccountEditor}
              className="flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 border-b border-line px-5 py-3 text-left transition hover:bg-sand/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-coin-soft text-choco">
                <UserCog size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-[16px] font-semibold">แก้ไขข้อมูลบัญชี</span>
                <span className="block text-xs text-muted">เปลี่ยนชื่อผู้ใช้ อีเมล และรหัสผ่านได้อย่างอิสระ</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCatManagerOpen(true)}
              className="flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 border-b border-line px-5 py-3 text-left transition hover:bg-sand/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-squirrel-soft text-rust">
                <Tag size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-[16px] font-semibold">จัดการหมวดหมู่ ({cats.length})</span>
                <span className="block text-xs text-muted">เพิ่ม แก้ไข หรือลบหมวดหมู่รายรับ-รายจ่าย พร้อมเลือกสีและไอคอน</span>
              </span>
            </button>

            <div className="flex min-h-[64px] items-center gap-3.5 border-b border-line px-5 py-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${soundOn ? 'bg-coin-soft text-choco' : 'bg-sand text-muted'}`}>
                {soundOn ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-head text-[16px] font-semibold">เสียงเอฟเฟกต์เหรียญ</p>
                <p className="text-xs text-muted">{soundOn ? 'เปิดอยู่ · มีเสียงกรุ๊งกริ๊งเมื่อหยอดกระปุกหรือจดเงิน' : 'ปิดเสียงเอฟเฟกต์ทั้งหมด'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundOn}
                onClick={toggleSound}
                className={`min-h-[38px] shrink-0 cursor-pointer rounded-xl px-3.5 font-head text-sm font-semibold transition ${
                  soundOn ? 'bg-choco text-coin' : 'bg-sand text-muted'
                }`}
              >
                {soundOn ? 'เปิดอยู่' : 'ปิดอยู่'}
              </button>
            </div>

            <div className="flex min-h-[64px] items-center gap-3.5 border-b border-line px-5 py-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${privacyHidden ? 'bg-choco text-coin' : 'bg-sand text-choco'}`}>
                {privacyHidden ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-head text-[16px] font-semibold">โหมดซ่อนยอดเงิน</p>
                <p className="text-xs text-muted">{privacyHidden ? 'กำลังเบลอตัวเลขยอดเงินเพื่อความเป็นส่วนตัว' : 'แสดงยอดเงินปกติ (กดสลับจากหน้าหลักได้ด้วย)'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={privacyHidden}
                onClick={togglePrivacy}
                className={`min-h-[38px] shrink-0 cursor-pointer rounded-xl px-3.5 font-head text-sm font-semibold transition ${
                  privacyHidden ? 'bg-choco text-coin' : 'bg-sand text-muted'
                }`}
              >
                {privacyHidden ? 'ซ่อนอยู่' : 'แสดงปกติ'}
              </button>
            </div>

            <div className="flex min-h-[64px] flex-wrap items-center gap-3 px-5 py-3 sm:flex-nowrap">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${pinEnabled ? 'bg-income-soft text-income' : 'bg-coin-soft text-choco'}`}>
                {pinEnabled ? <ShieldCheck size={20} aria-hidden /> : <Lock size={20} aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-head text-[16px] font-semibold whitespace-nowrap">ล็อกแอปด้วยรหัส PIN</p>
                <p className="text-xs text-muted">{pinEnabled ? 'เปิดใช้งานอยู่ · ถามรหัส PIN เมื่อเปิดแอปใหม่' : 'ตั้งรหัสตัวเลข 4–6 หลักเพื่อความเป็นส่วนตัว'}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {pinEnabled ? (
                  <>
                    <button
                      type="button"
                      onClick={lockNow}
                      className="min-h-[38px] cursor-pointer rounded-xl bg-choco px-3 font-head text-xs font-semibold whitespace-nowrap text-coin hover:brightness-110"
                    >
                      ล็อกทันที
                    </button>
                    <button
                      type="button"
                      onClick={openPinSet}
                      className="min-h-[38px] cursor-pointer rounded-xl bg-sand px-3 font-head text-xs font-semibold whitespace-nowrap text-choco hover:bg-[#EFE0C5]"
                    >
                      เปลี่ยน
                    </button>
                    <button
                      type="button"
                      onClick={openPinRemove}
                      className="min-h-[38px] cursor-pointer rounded-xl bg-expense-soft px-3 font-head text-xs font-semibold whitespace-nowrap text-expense hover:brightness-95"
                    >
                      ปิด
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={openPinSet}
                    className="min-h-[38px] cursor-pointer rounded-xl bg-choco px-3.5 font-head text-sm font-semibold whitespace-nowrap text-coin hover:brightness-110"
                  >
                    ตั้ง PIN
                  </button>
                )}
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <button
              type="button"
              onClick={exportCsv}
              className="flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 border-b border-line px-5 py-3 text-left transition hover:bg-sand/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-income-soft text-income">
                <Download size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-[16px] font-semibold">ส่งออกเป็นไฟล์ CSV</span>
                <span className="block text-xs text-muted">ดาวน์โหลดรายการทั้งหมดไปเปิดใน Excel หรือ Google Sheets</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setClearOpen(true)}
              className="flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 border-b border-line px-5 py-3 text-left transition hover:bg-expense-soft/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-expense-soft text-expense">
                <Trash2 size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-[16px] font-semibold text-expense">ล้างข้อมูลทั้งหมด</span>
                <span className="block text-xs text-muted">ลบรายการ กระเป๋า งบ กระปุก และรายการผ่อนทั้งหมดเพื่อเริ่มใหม่</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPinUnlocked(uid, false)
                logout()
                nav('/welcome', { replace: true })
              }}
              className="flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 px-5 py-3 text-left transition hover:bg-sand/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand text-muted">
                <LogOut size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-[16px] font-semibold">ออกจากระบบ</span>
                <span className="block text-xs text-muted">สลับบัญชีหรือกลับไปหน้าเริ่มต้น</span>
              </span>
            </button>
          </Card>
        </div>
      </div>

      {/* ชีตจัดการหมวดหมู่ */}
      <Sheet open={catManagerOpen} onClose={() => setCatManagerOpen(false)} title="จัดการหมวดหมู่">
        <div className="flex flex-col gap-4">
          <Segmented
            label="ประเภทหมวดหมู่"
            value={catTab}
            onChange={setCatTab}
            options={[
              { value: 'expense', label: 'รายจ่าย' },
              { value: 'income', label: 'รายรับ' },
            ]}
          />
          <div className="max-h-[46dvh] overflow-y-auto rounded-2xl border border-line/70 bg-card px-3 py-1">
            {visibleCats.map((c) => (
              <div key={c.id} className="flex items-center gap-3 border-b border-line/60 py-2.5 last:border-0">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-choco"
                  style={{ background: softColor(c.color) }}
                >
                  <Icon name={c.icon} size={20} color={c.color} />
                </span>
                <span className="min-w-0 flex-1 truncate font-head text-[16px] font-medium">{c.name}</span>
                <button
                  type="button"
                  aria-label={`แก้ไข ${c.name}`}
                  onClick={() => openCatEditor(c)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-sand/70 text-choco hover:bg-sand"
                >
                  <Pencil size={15} aria-hidden />
                </button>
              </div>
            ))}
          </div>
          <Button variant="dark" onClick={() => openCatEditor()}>
            <Plus size={18} aria-hidden /> เพิ่มหมวดหมู่{catTab === 'expense' ? 'รายจ่าย' : 'รายรับ'}
          </Button>
        </div>
      </Sheet>

      {/* ชีตเพิ่ม/แก้ไขหมวดหมู่ */}
      <Sheet open={catEdit != null} onClose={() => setCatEdit(null)} title={catEdit?.id ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่ใหม่'}>
        {catEdit && (
          <div className="flex flex-col gap-4">
            <Field
              label="ชื่อหมวดหมู่"
              placeholder="เช่น กาแฟ, สัตว์เลี้ยง, โบนัส"
              value={catEdit.name ?? ''}
              onChange={(e) => setCatEdit({ ...catEdit, name: e.target.value })}
            />
            <div>
              <p className="mb-2 font-head text-[15px] font-medium">สี</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="สีหมวดหมู่">
                {COLOR_PALETTE.map((col) => (
                  <button
                    key={col}
                    type="button"
                    role="radio"
                    aria-checked={catEdit.color === col}
                    aria-label={`สี ${col}`}
                    onClick={() => setCatEdit({ ...catEdit, color: col })}
                    className={`h-9 w-9 cursor-pointer rounded-full transition ${catEdit.color === col ? 'scale-110 ring-3 ring-choco ring-offset-2' : ''}`}
                    style={{ background: col }}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 font-head text-[15px] font-medium">ไอคอน</p>
              <div className="grid max-h-40 grid-cols-6 gap-2 overflow-y-auto p-1" role="radiogroup" aria-label="ไอคอนหมวดหมู่">
                {ICON_NAMES.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    role="radio"
                    aria-checked={catEdit.icon === ic}
                    aria-label={ic}
                    onClick={() => setCatEdit({ ...catEdit, icon: ic })}
                    className={`flex h-11 cursor-pointer items-center justify-center rounded-xl transition ${
                      catEdit.icon === ic ? 'bg-choco text-coin' : 'bg-card text-choco hover:bg-sand'
                    }`}
                  >
                    <Icon name={ic} size={20} />
                  </button>
                ))}
              </div>
            </div>
            <Button variant="dark" onClick={saveCategory}>
              บันทึกหมวดหมู่
            </Button>
            {catEdit.id && (
              <button type="button" onClick={() => deleteCategory(catEdit as Category)} className="min-h-[44px] text-sm text-expense hover:underline">
                ลบหมวดหมู่นี้
              </button>
            )}
          </div>
        )}
      </Sheet>

      {/* ชีตตั้งค่า/ปิดรหัส PIN */}
      <Sheet open={pinSheet != null} onClose={() => setPinSheet(null)} title={pinSheet === 'remove' ? 'ปิดรหัส PIN' : pinEnabled ? 'เปลี่ยนรหัส PIN' : 'ตั้งรหัส PIN'}>
        <div className="flex flex-col gap-4">
          {(pinEnabled || pinSheet === 'remove') && (
            <Field
              label="รหัส PIN ปัจจุบัน"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="กรอกรหัส PIN เดิม"
              value={oldPin}
              onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          )}
          {pinSheet === 'set' && (
            <>
              <Field
                label="รหัส PIN ใหม่ (ตัวเลข 4–6 หลัก)"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="เช่น 1234"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Field
                label="ยืนยันรหัส PIN ใหม่"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="กรอกรหัส PIN อีกครั้ง"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button variant="dark" onClick={savePin}>
                บันทึกรหัส PIN
              </Button>
            </>
          )}
          {pinSheet === 'remove' && (
            <Button variant="danger" onClick={confirmRemovePin}>
              ยืนยันปิดรหัส PIN
            </Button>
          )}
        </div>
      </Sheet>

      <Sheet open={accountOpen} onClose={() => !accountBusy && setAccountOpen(false)} title="แก้ไขข้อมูลบัญชี">
        <form onSubmit={saveAccount} noValidate className="flex flex-col gap-3.5">
          <Field
            label="ชื่อผู้ใช้ (ชื่อเล่น)"
            autoComplete="nickname"
            placeholder="ให้น้องกระรอกเรียกคุณว่า..."
            value={editNickname}
            onChange={(e) => setEditNickname(e.target.value)}
          />
          <Field
            label="อีเมล"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@gmail.com"
            value={editEmail}
            onChange={(e) => setEditEmail(e.target.value)}
          />
          <div className="mt-1 border-t border-line pt-3">
            <p className="mb-3 text-xs text-muted">เปลี่ยนรหัสผ่าน (เว้นว่างหากไม่ต้องการเปลี่ยน — ต้องยืนยันด้วยรหัสผ่านเดิม)</p>
            <div className="flex flex-col gap-3">
              <PasswordField
                label="รหัสผ่านเดิม"
                autoComplete="current-password"
                placeholder="กรอกรหัสผ่านปัจจุบันเพื่อยืนยัน"
                value={editCurrentPass}
                onChange={(e) => setEditCurrentPass(e.target.value)}
              />
              <PasswordField
                label="รหัสผ่านใหม่"
                autoComplete="new-password"
                placeholder="อย่างน้อย 8 ตัวอักษร"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                after={
                  editPassword ? (
                    <div className="mt-1.5">
                      <div className="grid grid-cols-4 gap-1.5" aria-hidden>
                        {[1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className="h-1.5 rounded-full transition-colors"
                            style={{ background: editPassStrength.score >= i ? editPassStrength.color : '#F0DEC6' }}
                          />
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-muted" aria-live="polite">
                        {editPassStrength.label && (
                          <span className="font-semibold" style={{ color: editPassStrength.score === 3 ? '#8a6d00' : editPassStrength.color }}>
                            {editPassStrength.label} ·{' '}
                          </span>
                        )}
                        {editPassStrength.hint}
                      </p>
                    </div>
                  ) : undefined
                }
              />
              {editPassword && (
                <PasswordField
                  label="ยืนยันรหัสผ่านใหม่"
                  autoComplete="new-password"
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  value={editConfirm}
                  onChange={(e) => setEditConfirm(e.target.value)}
                />
              )}
            </div>
          </div>
          {accountError && (
            <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
              {accountError}
            </p>
          )}
          <div className="mt-1 grid grid-cols-2 gap-3">
            <Button variant="secondary" disabled={accountBusy} onClick={() => setAccountOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={accountBusy}>
              {accountBusy ? 'กำลังบันทึก…' : 'บันทึก'}
            </Button>
          </div>
        </form>
      </Sheet>

      <Sheet open={clearOpen} onClose={() => setClearOpen(false)} title="ล้างข้อมูลทั้งหมด?">
        <p className="text-[15px] text-muted">
          รายการ กระเป๋า งบ กระปุก และรายการผ่อนทั้งหมดของบัญชีนี้จะถูกลบออกจากเครื่อง ย้อนกลับไม่ได้ (บัญชีผู้ใช้ยังอยู่) แนะนำให้ส่งออก CSV เก็บไว้ก่อน
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setClearOpen(false)}>
            ยกเลิก
          </Button>
          <Button variant="danger" onClick={clearAll}>
            ล้างข้อมูล
          </Button>
        </div>
      </Sheet>
    </Page>
  )
}
