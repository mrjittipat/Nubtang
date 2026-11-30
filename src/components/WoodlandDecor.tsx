/**
 * ลวดลายธรรมชาติป่าไม้ (Cozy Woodland) สำหรับเข้ากับน้องกระรอก Nubtung
 * ใช้ SVG น้ำหนักเบา และตั้ง pointer-events-none เพื่อไม่บังการคลิกทุกจุด
 */

/** ลวดลายกิ่งไม้และเนินเขาป่าจาง ๆ พื้นหลังทุกหน้าในแอป */
export function WoodlandCanvasDecor() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {/* กิ่งใบโอ๊คและลูกโอ๊คมุมขวาบน */}
      <svg
        viewBox="0 0 320 220"
        fill="none"
        className="absolute -top-4 -right-6 w-[230px] opacity-[0.16] sm:w-[290px] lg:w-[340px]"
      >
        <path
          d="M320 12C265 24 218 52 170 96C140 124 108 140 72 146"
          stroke="#4A2511"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* ใบไม้สีเขียวป่า */}
        <path
          d="M254 36C240 8 206 6 196 32C212 48 238 48 254 36Z"
          fill="#2F7A4A"
        />
        <path
          d="M204 68C178 46 144 58 144 86C166 96 192 86 204 68Z"
          fill="#4A8F5D"
        />
        <path
          d="M274 74C294 92 288 126 260 132C246 112 252 88 274 74Z"
          fill="#2F7A4A"
        />
        <path
          d="M150 112C126 98 96 112 100 138C122 146 142 132 150 112Z"
          fill="#E8862E"
        />
        <path
          d="M222 104C244 120 240 150 214 156C198 138 204 116 222 104Z"
          fill="#E8862E"
        />
        {/* ลูกโอ๊คเล็ก */}
        <g transform="translate(174 118) rotate(18)">
          <path d="M0 10C0 4 14 4 14 10V17C14 23 10 27 7 28C4 27 0 23 0 17V10Z" fill="#B5531A" />
          <path d="M-2 10C-2 3 16 3 16 10H-2Z" fill="#4A2511" />
          <path d="M7 3V-2" stroke="#4A2511" strokeWidth="2" strokeLinecap="round" />
        </g>
        {/* ละอองแสงแดดสีทอง */}
        <circle cx="118" cy="70" r="4" fill="#F5C518" />
        <circle cx="88" cy="108" r="2.5" fill="#F5C518" />
        <circle cx="242" cy="164" r="3" fill="#F5C518" />
      </svg>

      {/* เนินเขาและทิวสนจาง ๆ ด้านล่างหน้าจอ */}
      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        fill="none"
        className="absolute inset-x-0 bottom-0 h-[92px] w-full opacity-[0.11] sm:h-[125px] lg:h-[150px]"
      >
        <path
          d="M0 145C180 95 340 120 520 148C710 178 900 92 1140 122C1275 138 1365 112 1440 96V200H0V145Z"
          fill="#2F7A4A"
        />
        <path
          d="M0 165C220 132 410 176 660 156C890 138 1120 178 1440 138V200H0V165Z"
          fill="#4A2511"
          fillOpacity="0.45"
        />
      </svg>
    </div>
  )
}

/** ฉากหลังป่าอบอุ่นสำหรับหน้าต้อนรับและหน้าเข้าสู่ระบบ */
export function WoodlandAuthBackdrop({ compact = false }: { compact?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* แสงแดดลอดใบไม้ */}
      <div className="absolute -top-16 -left-16 h-60 w-60 rounded-full bg-coin/20 blur-3xl" />
      <div className="absolute top-1/3 -right-20 h-56 w-56 rounded-full bg-income/12 blur-3xl" />
      <div className="absolute -bottom-16 left-1/4 h-52 w-52 rounded-full bg-squirrel/14 blur-3xl" />

      {/* กิ่งไม้ห้อยมุมซ้ายบน */}
      <svg
        viewBox="0 0 220 150"
        fill="none"
        className={`absolute -top-2 -left-2 ${compact ? 'w-[145px] opacity-[0.22]' : 'w-[210px] opacity-[0.24]'}`}
      >
        <path d="M0 18C48 24 92 46 132 82" stroke="#4A2511" strokeWidth="3" strokeLinecap="round" />
        <path d="M44 26C56 4 86 6 92 28C78 40 56 38 44 26Z" fill="#2F7A4A" />
        <path d="M88 52C112 36 140 50 136 74C116 80 96 70 88 52Z" fill="#4A8F5D" />
        <path d="M36 52C16 68 22 96 46 100C58 84 52 64 36 52Z" fill="#E8862E" />
        <circle cx="152" cy="54" r="3.5" fill="#F5C518" />
        <circle cx="122" cy="102" r="2.5" fill="#F5C518" />
      </svg>

      {/* กิ่งไม้ห้อยมุมขวาบน */}
      <svg
        viewBox="0 0 220 150"
        fill="none"
        className={`absolute -top-2 -right-2 ${compact ? 'w-[145px] opacity-[0.22]' : 'w-[210px] opacity-[0.24]'}`}
      >
        <path d="M220 14C170 24 128 48 92 84" stroke="#4A2511" strokeWidth="3" strokeLinecap="round" />
        <path d="M174 26C162 4 134 8 128 30C144 42 164 38 174 26Z" fill="#4A8F5D" />
        <path d="M132 56C106 42 80 56 86 80C106 86 124 74 132 56Z" fill="#2F7A4A" />
        <path d="M184 56C202 72 196 98 172 102C160 86 166 68 184 56Z" fill="#E8862E" />
        <circle cx="72" cy="52" r="3" fill="#F5C518" />
      </svg>

      {/* เนินเขาป่าและต้นสนจิ๋วด้านล่าง */}
      <svg
        viewBox="0 0 600 130"
        preserveAspectRatio="none"
        fill="none"
        className={`absolute inset-x-0 bottom-0 w-full ${compact ? 'h-[72px] opacity-[0.18]' : 'h-[108px] opacity-[0.2]'}`}
      >
        {/* ต้นสนซ้าย */}
        <path d="M44 96L56 62L68 96H44Z" fill="#2F7A4A" />
        <path d="M48 80L56 52L64 80H48Z" fill="#3D8B58" />
        <path d="M72 102L81 74L90 102H72Z" fill="#2F7A4A" />
        {/* ต้นสนขวา */}
        <path d="M518 98L530 60L542 98H518Z" fill="#2F7A4A" />
        <path d="M522 80L530 50L538 80H522Z" fill="#3D8B58" />
        <path d="M548 104L557 78L566 104H548Z" fill="#2F7A4A" />
        {/* เนินเขา */}
        <path d="M0 98C95 66 200 84 305 100C415 116 505 70 600 88V130H0V98Z" fill="#2F7A4A" />
        <path d="M0 112C130 92 255 120 395 104C495 92 555 110 600 104V130H0V112Z" fill="#4A2511" fillOpacity="0.45" />
      </svg>
    </div>
  )
}

/** ลวดลายใบไม้จาง ๆ ใน Sidebar ด้านล่าง */
export function SidebarBotanicalAccent() {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      aria-hidden
      className="pointer-events-none absolute right-0 bottom-14 w-[140px] opacity-[0.12]"
    >
      <path d="M180 125C136 112 102 86 76 46" stroke="#4A2511" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M132 102C128 76 148 58 170 68C164 88 150 98 132 102Z" fill="#2F7A4A" />
      <path d="M104 78C80 76 68 54 84 38C100 46 106 62 104 78Z" fill="#4A8F5D" />
      <path d="M114 96C94 112 72 104 72 84C90 80 104 86 114 96Z" fill="#E8862E" />
      <circle cx="64" cy="30" r="3" fill="#F5C518" />
    </svg>
  )
}
