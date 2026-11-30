import { hashPassword, randomSalt } from './crypto'

const storageKey = (uid: number) => `nubtung:pin:${uid}`
const unlockKey = (uid: number) => `nubtung:pin-unlocked:${uid}`

interface StoredPin {
  hash: string
  salt: string
  length: number
}

function readStored(uid: number): StoredPin | null {
  try {
    const raw = localStorage.getItem(storageKey(uid))
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredPin
    if (!parsed?.hash || !parsed?.salt || !parsed?.length) return null
    return parsed
  } catch {
    return null
  }
}

export function hasPin(uid: number): boolean {
  return readStored(uid) != null
}

export function pinLength(uid: number): number {
  return readStored(uid)?.length ?? 4
}

export async function setPin(uid: number, pin: string): Promise<void> {
  const salt = randomSalt()
  const hash = await hashPassword(pin, salt)
  const payload: StoredPin = { hash, salt, length: pin.length }
  localStorage.setItem(storageKey(uid), JSON.stringify(payload))
  sessionStorage.setItem(unlockKey(uid), '1')
}

export async function verifyPin(uid: number, pin: string): Promise<boolean> {
  const stored = readStored(uid)
  if (!stored) return true
  const hash = await hashPassword(pin, stored.salt)
  return hash === stored.hash
}

export function removePin(uid: number): void {
  localStorage.removeItem(storageKey(uid))
  sessionStorage.removeItem(unlockKey(uid))
}

export function isPinUnlocked(uid: number): boolean {
  if (!hasPin(uid)) return true
  return sessionStorage.getItem(unlockKey(uid)) === '1'
}

export function setPinUnlocked(uid: number, unlocked: boolean): void {
  if (unlocked) sessionStorage.setItem(unlockKey(uid), '1')
  else sessionStorage.removeItem(unlockKey(uid))
}
