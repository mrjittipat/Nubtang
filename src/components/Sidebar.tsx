import { Link, NavLink } from 'react-router'
import { ChartPie, CreditCard, House, PiggyBank, Plus, ScanLine, Settings, Wallet, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { SidebarBotanicalAccent } from './WoodlandDecor'

const MAIN_ITEMS: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'หน้าหลัก', Icon: House },
  { to: '/summary', label: 'สรุปภาพรวม', Icon: ChartPie },
  { to: '/budget', label: 'กระปุก & งบ', Icon: PiggyBank },
]

const MANAGE_ITEMS: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/wallets', label: 'กระเป๋าเงิน', Icon: Wallet },
  { to: '/installments', label: 'ผ่อนสินค้า', Icon: CreditCard },
  { to: '/scan', label: 'สแกนสลิป', Icon: ScanLine },
]

function SidebarLink({ to, label, Icon }: { to: string; label: string; Icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `group flex min-h-[42px] items-center gap-3 rounded-2xl px-3.5 font-head text-[15px] transition-all ${
          isActive
            ? 'bg-gradient-to-r from-[#4A2511] via-[#532B14] to-[#2F623C] font-semibold text-white shadow-[0_6px_16px_rgba(47,98,60,0.22)]'
            : 'text-choco/80 hover:bg-income-soft/55 hover:text-choco'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={19} className={isActive ? 'text-coin' : 'text-muted transition group-hover:text-choco'} aria-hidden />
          <span className="flex-1 truncate">{label}</span>
          {isActive && <span className="h-1.5 w-1.5 rounded-full bg-coin" aria-hidden />}
        </>
      )}
    </NavLink>
  )
}

/** เมนูด้านซ้ายสำหรับจอคอม/โน้ตบุ๊ก (≥1024px) */
export default function Sidebar() {
  const { user } = useAuth()
  return (
    <aside
      aria-label="เมนูหลัก"
      className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-hidden border-r border-[#E6D5B8] bg-[#FFFDF8]/94 px-4 py-5 text-choco shadow-[4px_0_24px_rgba(74,37,17,0.04)] backdrop-blur-md lg:flex"
    >
      <SidebarBotanicalAccent />
      <Link to="/" className="relative z-10 flex items-center gap-3 rounded-2xl px-2 py-1 transition hover:bg-income-soft/45">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-coin-soft to-income-soft ring-2 ring-income/25">
          <img src="/nubtung-mark.png" alt="" className="h-10 w-10 rounded-full" />
        </span>
        <span>
          <span className="block font-head text-[21px] leading-none font-bold tracking-tight text-brand">Nubtung</span>
          <span className="mt-0.5 block text-xs font-medium text-income">นับตังค์ · ป่าแห่งการออม</span>
        </span>
      </Link>

      <Link
        to="/add"
        className="mt-4 flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#EE923A] to-[#E37E24] font-head text-[16px] font-semibold text-choco shadow-[0_8px_20px_rgba(232,134,46,0.3)] transition hover:brightness-[1.03] active:scale-[0.98]"
      >
        <Plus size={20} strokeWidth={2.4} aria-hidden /> เพิ่มรายการ
      </Link>

      <nav className="mt-5 flex flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
        <div>
          <p className="mb-1.5 px-3 font-head text-[11px] font-semibold tracking-wider text-muted/80 uppercase">ภาพรวม</p>
          <div className="flex flex-col gap-1">
            {MAIN_ITEMS.map((item) => (
              <SidebarLink key={item.to} {...item} />
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 px-3 font-head text-[11px] font-semibold tracking-wider text-muted/80 uppercase">จัดการการเงิน</p>
          <div className="flex flex-col gap-1">
            {MANAGE_ITEMS.map((item) => (
              <SidebarLink key={item.to} {...item} />
            ))}
          </div>
        </div>

        <div className="mt-auto pt-2">
          <SidebarLink to="/settings" label="ตั้งค่า" Icon={Settings} />
        </div>
      </nav>

      {user && (
        <Link
          to="/settings"
          className="mt-3 flex items-center gap-3 rounded-2xl border border-line/70 bg-cream/90 px-3 py-2.5 transition hover:border-squirrel/60 hover:bg-sand/50"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-squirrel-soft to-coin-soft font-head text-sm font-bold text-rust">
            {user.nickname.slice(0, 1)}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-head text-[14px] font-semibold leading-tight">{user.nickname}</span>
            <span className="block truncate text-[11px] text-muted">{user.email}</span>
          </span>
        </Link>
      )}
    </aside>
  )
}
