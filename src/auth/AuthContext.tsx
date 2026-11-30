import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { db } from '../db/db'
import type { User } from '../db/types'
import { hashPassword, randomSalt, safeEqual } from './crypto'
import { isValidEmail } from './validate'
import { runAutoCharges } from '../db/repo'

const SESSION_KEY = 'nubtung.session'

interface AuthValue {
  user: User | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  register: (nickname: string, email: string, password: string) => Promise<User>
  hasAccount: (email: string) => Promise<boolean>
  resetPassword: (email: string, newPassword: string) => Promise<void>
  updateProfile: (updates: {
    nickname?: string
    email?: string
    currentPassword?: string
    newPassword?: string
  }) => Promise<User>
  logout: () => void
}

const Ctx = createContext<AuthValue | null>(null)

export class AuthError extends Error {}

function readSession(): number | null {
  try {
    const v = localStorage.getItem(SESSION_KEY)
    return v ? Number(v) : null
  } catch {
    return null
  }
}

function writeSession(id: number | null) {
  try {
    if (id == null) localStorage.removeItem(SESSION_KEY)
    else localStorage.setItem(SESSION_KEY, String(id))
  } catch {
    /* ไม่มี localStorage: ใช้ได้เฉพาะรอบนี้ */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const id = readSession()
    if (id == null) {
      setReady(true)
      return
    }
    db.users
      .get(id)
      .then(async (u) => {
        if (u) {
          setUser(u)
          await runAutoCharges(u.id!)
        } else writeSession(null)
      })
      .catch(() => writeSession(null))
      .finally(() => setReady(true))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const e = email.trim().toLowerCase()
    if (!isValidEmail(e)) throw new AuthError('รูปแบบอีเมลไม่ถูกต้อง')
    if (!password) throw new AuthError('กรุณากรอกรหัสผ่าน')
    const u = await db.users.where('email').equals(e).first()
    if (!u) throw new AuthError('ไม่พบบัญชีนี้ ลองสมัครสมาชิกก่อนนะ')
    const h = await hashPassword(password, u.salt)
    if (!safeEqual(h, u.passwordHash)) throw new AuthError('รหัสผ่านไม่ถูกต้อง')
    writeSession(u.id!)
    setUser(u)
    await runAutoCharges(u.id!)
  }, [])

  const register = useCallback(async (nickname: string, email: string, password: string) => {
    const e = email.trim().toLowerCase()
    if (!nickname.trim()) throw new AuthError('กรุณาใส่ชื่อเล่น')
    if (!isValidEmail(e)) throw new AuthError('รูปแบบอีเมลไม่ถูกต้อง')
    if (password.length < 8) throw new AuthError('รหัสผ่านต้องมีอย่างน้อย 8 ตัว')
    if (await db.users.where('email').equals(e).count()) throw new AuthError('อีเมลนี้มีบัญชีอยู่แล้ว')
    const salt = randomSalt()
    const passwordHash = await hashPassword(password, salt)
    const u: User = { nickname: nickname.trim(), email: e, passwordHash, salt }
    u.id = (await db.users.add(u)) as number
    writeSession(u.id)
    setUser(u)
    return u
  }, [])

  const hasAccount = useCallback(async (email: string) => {
    const e = email.trim().toLowerCase()
    if (!isValidEmail(e)) return false
    return (await db.users.where('email').equals(e).count()) > 0
  }, [])

  const resetPassword = useCallback(async (email: string, newPassword: string) => {
    const e = email.trim().toLowerCase()
    if (!isValidEmail(e)) throw new AuthError('รูปแบบอีเมลไม่ถูกต้อง')
    if (newPassword.length < 8) throw new AuthError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร')
    const u = await db.users.where('email').equals(e).first()
    if (!u || u.id == null) throw new AuthError('ไม่พบบัญชีอีเมลนี้ในระบบ')
    const salt = randomSalt()
    const passwordHash = await hashPassword(newPassword, salt)
    await db.users.update(u.id, { salt, passwordHash })
  }, [])

  const updateProfile = useCallback(
    async (updates: { nickname?: string; email?: string; currentPassword?: string; newPassword?: string }) => {
      if (!user || user.id == null) throw new AuthError('ยังไม่ได้เข้าสู่ระบบ')
      const patch: Partial<User> = {}

      if (updates.nickname !== undefined) {
        const cleanNick = updates.nickname.trim()
        if (!cleanNick) throw new AuthError('กรุณาใส่ชื่อผู้ใช้')
        patch.nickname = cleanNick
      }

      if (updates.email !== undefined) {
        const cleanEmail = updates.email.trim().toLowerCase()
        if (!isValidEmail(cleanEmail)) throw new AuthError('รูปแบบอีเมลไม่ถูกต้อง')
        if (cleanEmail !== user.email) {
          const dup = await db.users.where('email').equals(cleanEmail).first()
          if (dup && dup.id !== user.id) throw new AuthError('อีเมลนี้ถูกใช้โดยบัญชีอื่นแล้ว')
        }
        patch.email = cleanEmail
      }

      if (updates.newPassword !== undefined && updates.newPassword !== '') {
        if (!updates.currentPassword) {
          throw new AuthError('กรุณากรอกรหัสผ่านเดิมเพื่อยืนยันการเปลี่ยนรหัสผ่าน')
        }
        const currentHash = await hashPassword(updates.currentPassword, user.salt)
        if (!safeEqual(currentHash, user.passwordHash)) {
          throw new AuthError('รหัสผ่านเดิมไม่ถูกต้อง')
        }
        if (updates.newPassword.length < 8) throw new AuthError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร')
        const salt = randomSalt()
        const passwordHash = await hashPassword(updates.newPassword, salt)
        patch.salt = salt
        patch.passwordHash = passwordHash
      }

      await db.users.update(user.id, patch)
      const next: User = { ...user, ...patch }
      setUser(next)
      return next
    },
    [user],
  )

  const logout = useCallback(() => {
    writeSession(null)
    setUser(null)
  }, [])

  return (
    <Ctx.Provider value={{ user, ready, login, register, hasAccount, resetPassword, updateProfile, logout }}>
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth ต้องอยู่ใน AuthProvider')
  return v
}

/** ใช้ในหน้าที่ล็อกอินแล้วเท่านั้น */
export function useUserId(): number {
  const { user } = useAuth()
  return user?.id ?? -1
}
