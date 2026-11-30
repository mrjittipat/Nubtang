import { createContext, useContext, useState, type ReactNode } from 'react'

const KEY = 'nubtung:privacy'

interface PrivacyApi {
  hidden: boolean
  toggle: () => void
  maskCls: string
}

const Ctx = createContext<PrivacyApi>({ hidden: false, toggle: () => {}, maskCls: '' })

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1'
    } catch {
      return false
    }
  })

  function toggle() {
    setHidden((prev) => {
      const next = !prev
      try {
        localStorage.setItem(KEY, next ? '1' : '0')
      } catch {
        // ignore
      }
      return next
    })
  }

  const maskCls = hidden ? 'blur-[8px] select-none transition-[filter] duration-200' : 'transition-[filter] duration-200'

  return <Ctx.Provider value={{ hidden, toggle, maskCls }}>{children}</Ctx.Provider>
}

export const usePrivacy = () => useContext(Ctx)
