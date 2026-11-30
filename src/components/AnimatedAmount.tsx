import { useEffect, useRef, useState } from 'react'

/** เลื่อนตัวเลขเงิน (หน่วยสตางค์) แบบนุ่มนวลเมื่อยอดเปลี่ยน */
export function useAnimatedSatang(target: number, durationMs = 420): number {
  const [value, setValue] = useState(target)
  const fromRef = useRef(target)

  useEffect(() => {
    const startVal = fromRef.current
    if (startVal === target) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      fromRef.current = target
      setValue(target)
      return
    }
    let raf = 0
    const startTime = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / durationMs)
      const eased = 1 - Math.pow(1 - p, 3)
      const cur = Math.round(startVal + (target - startVal) * eased)
      fromRef.current = cur
      setValue(cur)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, durationMs])

  return value
}
