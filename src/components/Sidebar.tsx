import { Link, NavLink } from 'react-router'
import { ChartPie, CreditCard, House, PiggyBank, Plus, ScanLine, Settings, Wallet, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

const ITEMS: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'หน้าหลัก', Icon: House },
  { to: '/summary', label: 'สรุป', Icon: ChartPie },
  { to: '/budget', label: 'กระปุก & งบ', Icon: PiggyBank },
  { to: '/wallets', label: 'กระเป๋าเงิน', Icon: Wallet },
  { to: '/installments', label: 'ผ่อนสินค้า', Icon: CreditCard },
  { to: '/scan', label: 'สแกนสลิป', Icon: ScanLine },
  { to: '/settings', label: 'ตั้งค่า', Icon: Settings },
]

/** เมนูด้านซ้ายสำหรับจอคอม/โน้ตบุ๊ก (≥1024px) */
export default function Sidebar() {
  const { user } = useAuth()
  return (
    <aside
      aria-label="เมนูหลัก"
      className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-cream px-3.5 py-5 text-choco lg:flex"
    >
      <Link to="/" className="flex items-center gap-2.5 px-2">
        <img src="/nubtung-mark.png" alt="" className="h-10 w-10 rounded-full" />
        <span>
          <span className="block font-head text-[20px] leading-none font-bold text-brand">Nubtung</span>
          <span className="block text-xs text-rust">นับตังค์</span>
        </span>
      </Link>
      <Link
        to="/add"
        className="mt-4 flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-squirrel font-head text-[16px] font-semibold text-choco shadow-[0_6px_16px_rgba(232,134,46,0.28)] transition hover:brightness-95 active:scale-[0.98]"
      >
        <Plus size={20} aria-hidden /> เพิ่มรายการ
      </Link>
      <nav className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto">
        {ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 font-head text-[15px] transition ${
                isActive ? 'bg-choco font-semibold text-white' : 'text-choco hover:bg-sand/80'
              }`
            }
          >
            <Icon size={19} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      {user && (
        <Link to="/settings" className="mt-3 flex items-center gap-2.5 rounded-2xl px-2.5 py-2.5 transition hover:bg-sand">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-squirrel-soft font-head text-sm font-semibold text-rust">
            {user.nickname.slice(0, 1)}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-head text-[15px] font-medium">{user.nickname}</span>
            <span className="block truncate text-xs text-muted">{user.email}</span>
          </span>
        </Link>
      )}
    </aside>
  )
}
