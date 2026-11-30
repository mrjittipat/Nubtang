import { NavLink, Link } from 'react-router'
import { House, ChartPie, PiggyBank, User, Plus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

function Tab({ to, label, Icon }: { to: string; label: string; Icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-xs transition ${
          isActive ? 'font-semibold text-choco' : 'text-muted'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={23} strokeWidth={isActive ? 2.4 : 1.8} aria-hidden />
          <span>{label}</span>
          {isActive && <span className="absolute bottom-1.5 h-1 w-5 rounded-full bg-gradient-to-r from-income to-squirrel" aria-hidden />}
        </>
      )}
    </NavLink>
  )
}

export default function BottomNav() {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line/80 bg-card/90 pb-safe shadow-[0_-8px_28px_rgba(74,37,17,0.06)] backdrop-blur-lg lg:hidden"
    >
      <div className="mx-auto flex h-[72px] max-w-[640px] items-stretch px-2">
        <Tab to="/" label="หน้าหลัก" Icon={House} />
        <Tab to="/summary" label="สรุป" Icon={ChartPie} />
        <div className="relative flex flex-1 justify-center">
          <Link
            to="/add"
            aria-label="เพิ่มรายการ"
            className="absolute -top-6 flex h-[66px] w-[66px] items-center justify-center rounded-[22px] border-[4px] border-cream bg-gradient-to-b from-[#EE923A] to-[#E37E24] text-choco shadow-[0_10px_24px_rgba(232,134,46,0.4)] transition active:scale-95"
          >
            <Plus size={30} strokeWidth={2.6} aria-hidden />
          </Link>
        </div>
        <Tab to="/budget" label="กระปุก" Icon={PiggyBank} />
        <Tab to="/wallets" label="ฉัน" Icon={User} />
      </div>
    </nav>
  )
}
