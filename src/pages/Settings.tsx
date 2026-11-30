import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Download, LogOut, Trash2 } from 'lucide-react'
import { useAuth, useUserId } from '../auth/AuthContext'
import { useCategoryMap, useTransactions, useWalletMap, useWallets } from '../db/hooks'
import { clearUserData } from '../db/repo'
import { ensureUserDefaults } from '../db/seed'
import { dayKey } from '../lib/date'
import { downloadText, toCsv } from '../lib/csv'
import { Page } from '../components/AppShell'
import { BackButton, Button, Card, Mascot, Sheet } from '../components/ui'
import { useToast } from '../components/Toast'

export default function Settings() {
  const uid = useUserId()
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const wallets = useWallets()
  const walletMap = useWalletMap()
  const catMap = useCategoryMap()
  const txs = useTransactions()
  const [clearOpen, setClearOpen] = useState(false)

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

  return (
    <Page width="medium" className="pt-[calc(16px+env(safe-area-inset-top))] lg:pt-6">
      <header className="flex items-center gap-3">
        <div className="lg:hidden">
          <BackButton to="/wallets" label="กลับหน้ากระเป๋าเงิน" />
        </div>
        <h1 className="font-head text-[26px] font-bold lg:text-[28px]">ตั้งค่า</h1>
      </header>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="hero-choco rounded-[28px] p-5 text-white sm:p-6">
          <div className="flex items-center gap-4">
            <span className="rounded-full ring-2 ring-coin/60">
              <Mascot size={62} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-head text-[22px] font-bold">{user?.nickname}</p>
              <p className="truncate text-sm text-white/75">{user?.email}</p>
            </div>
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

        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={exportCsv}
            className="flex min-h-[64px] w-full items-center gap-3.5 border-b border-line px-5 py-3 text-left transition hover:bg-sand/40"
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
            className="flex min-h-[64px] w-full items-center gap-3.5 border-b border-line px-5 py-3 text-left transition hover:bg-expense-soft/40"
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
              logout()
              nav('/welcome', { replace: true })
            }}
            className="flex min-h-[64px] w-full items-center gap-3.5 px-5 py-3 text-left transition hover:bg-sand/40"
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
