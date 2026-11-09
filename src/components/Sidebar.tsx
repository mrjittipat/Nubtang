import { Link, NavLink } from 'react-router'
import { ChartPie, CreditCard, House, PiggyBank, Plus, ScanLine, Wallet, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

const ITEMS: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'หน้าหลัก', Icon: House },
  { to: '/summary', label: 'สรุป', Icon: ChartPie },
  { to: '/budget', label: 'กระปุก & งบ', Icon: PiggyBank },
  { to: '/wallets', label: 'กระเป๋าเงิน', Icon: Wallet },
  { to: '/installments', label: 'ผ่อนสินค้า', Icon: CreditCard },
  { to: '/scan', label: 'สแกนสลิป', Icon: ScanLine },
]

/** เมนูด้านซ้ายสำหรับจอคอม/โน้ตบุ๊ก (≥1024px) */
export default function Sidebar() {
  const { user } = useAuth()
  return (
    <aside
      aria-label="เมนูหลัก"
      className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-cream px-4 py-6 text-choco lg:flex"
    >
      <Link to="/" className="flex items-center gap-3 px-2">
        <img src="/nubtung-mark.png" alt="" className="h-12 w-12 rounded-full" />
        <span>
          <span className="block font-head text-[22px] leading-none font-bold text-brand">Nubtung</span>
          <span className="block text-sm text-rust">นับตังค์</span>
        </span>
      </Link>
      <Link
        to="/add"
        className="mt-6 flex min-h-[52px] items-center justify-center gap-2 rounded-[18px] bg-squirrel font-head text-[17px] font-semibold text-choco shadow-[0_8px_20px_rgba(232,134,46,0.28)] active:scale-[0.98]"
      >
        <Plus size={22} aria-hidden /> เพิ่มรายการ
      </Link>
      <nav className="mt-6 flex flex-col gap-1">
        {ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex min-h-[48px] items-center gap-3 rounded-2xl px-4 font-head text-[16px] ${
                isActive ? 'bg-choco font-semibold text-white' : 'text-choco hover:bg-sand'
              }`
            }
          >
            <Icon size={21} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      {user && (
        <Link to="/wallets" className="mt-auto flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-sand">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-squirrel-soft font-head font-semibold text-rust">
            {user.nickname.slice(0, 1)}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-head font-medium">{user.nickname}</span>
            <span className="block truncate text-xs text-muted">{user.email}</span>
          </span>
        </Link>
      )}
    </aside>
  )
}
