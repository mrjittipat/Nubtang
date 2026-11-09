import { describe, expect, it } from 'vitest'
import { hashPassword, sha256, toHex } from './crypto'
import { isValidEmail, passwordStrength } from './validate'

describe('crypto', () => {
  it('sha256 ตรงกับค่ามาตรฐาน', () => {
    expect(toHex(sha256(new TextEncoder().encode('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
    expect(toHex(sha256(new Uint8Array(0)))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })
  it('PBKDF2 แบบ JS ให้ผลเท่ากับ Web Crypto', async () => {
    const salt = '00112233445566778899aabbccddeeff'
    const a = await hashPassword('รหัสลับ#2569', salt)
    const b = await hashPassword('รหัสลับ#2569', salt, { forceJs: true })
    expect(b).toBe(a)
    expect(await hashPassword('อื่น', salt)).not.toBe(a)
  })
})

describe('ตรวจข้อมูลสมัคร', () => {
  it('รูปแบบอีเมล', () => {
    expect(isValidEmail('name@email.com')).toBe(true)
    expect(isValidEmail('name@email')).toBe(false)
    expect(isValidEmail('ไม่ใช่อีเมล')).toBe(false)
  })
  it('ความแข็งแรงรหัสผ่าน 4 ระดับ', () => {
    expect(passwordStrength('').score).toBe(0)
    expect(passwordStrength('abc').score).toBe(1)
    expect(passwordStrength('abcdefgh').score).toBe(2)
    expect(passwordStrength('abcdefg1!').score).toBe(3)
    expect(passwordStrength('Abcdefg1!').score).toBe(4)
  })
})
