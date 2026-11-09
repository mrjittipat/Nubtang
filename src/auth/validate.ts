export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}

export interface Strength {
  /** 0 = ยังไม่พิมพ์, 1–4 */
  score: 0 | 1 | 2 | 3 | 4
  label: string
  hint: string
  color: string
}

const LEVELS: Omit<Strength, 'score' | 'hint'>[] = [
  { label: '', color: '#F0DEC6' },
  { label: 'อ่อนมาก', color: '#C0392B' },
  { label: 'พอใช้', color: '#E8862E' },
  { label: 'ดี', color: '#F5C518' },
  { label: 'แข็งแรงมาก', color: '#2F7A4A' },
]

export function passwordStrength(pw: string): Strength {
  if (!pw) return { score: 0, ...LEVELS[0], hint: 'ใช้อย่างน้อย 8 ตัว ผสมตัวเลขและสัญลักษณ์' }
  const hasLen = pw.length >= 8
  const hasNum = /\d/.test(pw)
  const hasSym = /[^A-Za-z0-9฀-๿]/.test(pw)
  const hasMix = /[a-z]/.test(pw) && /[A-Z]/.test(pw)
  const long = pw.length >= 12
  let s = 1
  if (hasLen) s++
  if (hasLen && hasNum && (hasSym || hasMix)) s++
  if (hasLen && hasNum && hasSym && (hasMix || long)) s++
  const score = Math.min(4, s) as 1 | 2 | 3 | 4
  let hint = 'เยี่ยม! รหัสผ่านนี้เดายากมาก'
  if (!hasLen) hint = `อีก ${8 - pw.length} ตัวก็ครบ 8 ตัวแล้ว`
  else if (!hasNum) hint = 'ลองเพิ่มตัวเลขสักตัว'
  else if (!hasSym) hint = 'เพิ่มสัญลักษณ์ เช่น ! @ # จะปลอดภัยขึ้น'
  else if (score < 4) hint = 'ใช้ตัวพิมพ์ใหญ่-เล็ก หรือยาว 12 ตัวขึ้นไปจะดีที่สุด'
  return { score, ...LEVELS[score], hint }
}
