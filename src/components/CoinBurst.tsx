import { useEffect, useRef, useState } from 'react'

interface CoinParticle {
  id: number
  left: number
  delay: number
  duration: number
  drift: number
  size: number
  spin: number
}

export function CoinBurst() {
  const [coins, setCoins] = useState<CoinParticle[]>([])
  const seq = useRef(0)

  useEffect(() => {
    const onBurst = (e: Event) => {
      const intensity = (e as CustomEvent<{ intensity?: 'normal' | 'big' }>).detail?.intensity ?? 'normal'
      const count = intensity === 'big' ? 28 : 14
      const batch: CoinParticle[] = Array.from({ length: count }, () => ({
        id: ++seq.current,
        left: 12 + Math.random() * 76,
        delay: Math.random() * 0.32,
        duration: 1.05 + Math.random() * 0.55,
        drift: (Math.random() - 0.5) * 120,
        size: 24 + Math.round(Math.random() * 14),
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.round(Math.random() * 360)),
      }))
      setCoins((prev) => [...prev, ...batch])
      const ids = new Set(batch.map((c) => c.id))
      window.setTimeout(() => {
        setCoins((prev) => prev.filter((c) => !ids.has(c.id)))
      }, 2000)
    }
    window.addEventListener('nubtung:coins', onBurst)
    return () => window.removeEventListener('nubtung:coins', onBurst)
  }, [])

  if (coins.length === 0) return null

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {coins.map((c) => (
        <span
          key={c.id}
          className="anim-coin absolute -top-12"
          style={
            {
              left: `${c.left}%`,
              width: c.size,
              height: c.size,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
              '--coin-drift': `${c.drift}px`,
              '--coin-spin': `${c.spin}deg`,
            } as React.CSSProperties
          }
        >
          <svg viewBox="0 0 36 36" width={c.size} height={c.size} className="drop-shadow-[0_4px_8px_rgba(74,37,17,0.22)]">
            <circle cx="18" cy="18" r="16" fill="#F5C518" stroke="#C98A00" strokeWidth="2.5" />
            <circle cx="18" cy="18" r="12" fill="none" stroke="#FFF2B2" strokeWidth="1.5" strokeDasharray="3 2" />
            <text x="18" y="23.5" textAnchor="middle" fill="#4A2511" fontSize="16" fontWeight="700" fontFamily="Kanit, sans-serif">
              ฿
            </text>
          </svg>
        </span>
      ))}
    </div>
  )
}
