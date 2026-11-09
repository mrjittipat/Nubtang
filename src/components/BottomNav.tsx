import { NavLink, Link } from 'react-router'
import { House, ChartPie, PiggyBank, User, Plus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

function Tab({ to, label, Icon }: { to: string; label: string; Icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-xs ${
          isActive ? 'font-semibold text-choco' : 'text-muted'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={24} strokeWidth={isActive ? 2.4 : 1.8} aria-hidden />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export default function BottomNav() {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream pb-safe lg:hidden"
    >
      <div className="mx-auto flex h-[72px] max-w-[640px] items-stretch px-2">
        <Tab to="/" label="หน้าหลัก" Icon={House} />
        <Tab to="/summary" label="สรุป" Icon={ChartPie} />
        <div className="relative flex flex-1 justify-center">
          <Link
            to="/add"
            aria-label="เพิ่มรายการ"
            className="absolute -top-6 flex h-[68px] w-[68px] items-center justify-center rounded-[22px] border-[5px] border-cream bg-squirrel text-choco shadow-[0_8px_20px_rgba(232,134,46,0.35)] transition active:scale-95"
          >
            <Plus size={32} strokeWidth={2.6} aria-hidden />
          </Link>
        </div>
        <Tab to="/budget" label="กระปุก" Icon={PiggyBank} />
        <Tab to="/wallets" label="ฉัน" Icon={User} />
      </div>
    </nav>
  )
}
