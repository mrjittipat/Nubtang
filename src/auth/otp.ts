export type OtpPurpose = 'reset' | 'register'

export interface RequestOtpResult {
  mode: 'email' | 'demo'
  expiresIn: number
  cooldown: number
  demoCode?: string
}

export class OtpError extends Error {
  retryAfter?: number
  constructor(message: string, retryAfter?: number) {
    super(message)
    this.retryAfter = retryAfter
  }
}

export async function requestEmailOtp(email: string, purpose: OtpPurpose = 'reset'): Promise<RequestOtpResult> {
  let res: Response
  try {
    res = await fetch('/api/auth/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, purpose }),
    })
  } catch {
    throw new OtpError('เชื่อมต่อเซิร์ฟเวอร์ส่ง OTP ไม่ได้ กรุณาตรวจสอบว่าเปิดระบบหลังบ้านแล้ว')
  }

  let data: { ok?: boolean; error?: string; mode?: 'email' | 'demo'; expiresIn?: number; cooldown?: number; demoCode?: string; retryAfter?: number } = {}
  try {
    data = await res.json()
  } catch {
    throw new OtpError('เซิร์ฟเวอร์ส่ง OTP ตอบกลับไม่ถูกต้อง')
  }

  if (!res.ok || !data.ok) {
    throw new OtpError(data.error || 'ส่งรหัส OTP ไม่สำเร็จ ลองใหม่อีกครั้ง', data.retryAfter)
  }

  return {
    mode: data.mode ?? 'email',
    expiresIn: data.expiresIn ?? 300,
    cooldown: data.cooldown ?? 45,
    demoCode: data.demoCode,
  }
}

export async function verifyEmailOtp(email: string, code: string, purpose: OtpPurpose = 'reset'): Promise<void> {
  let res: Response
  try {
    res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, purpose }),
    })
  } catch {
    throw new OtpError('เชื่อมต่อเซิร์ฟเวอร์ตรวจสอบ OTP ไม่ได้ กรุณาลองใหม่อีกครั้ง')
  }

  let data: { ok?: boolean; error?: string } = {}
  try {
    data = await res.json()
  } catch {
    throw new OtpError('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง')
  }

  if (!res.ok || !data.ok) {
    throw new OtpError(data.error || 'รหัส OTP ไม่ถูกต้อง')
  }
}

export function requestPasswordOtp(email: string): Promise<RequestOtpResult> {
  return requestEmailOtp(email, 'reset')
}

export function verifyPasswordOtp(email: string, code: string): Promise<void> {
  return verifyEmailOtp(email, code, 'reset')
}
