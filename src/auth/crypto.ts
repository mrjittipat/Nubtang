/**
 * PBKDF2-HMAC-SHA256 สำหรับ hash รหัสผ่าน
 * ใช้ Web Crypto ถ้ามี (localhost/HTTPS) ไม่เช่นนั้นใช้โค้ด JS ด้านล่าง
 * เพราะเปิดผ่าน http://<IP เครื่อง>:8080 บนมือถือ crypto.subtle จะไม่มีให้ใช้
 * ทั้งสองทางให้ผลลัพธ์เหมือนกัน (มี unit test)
 */

export const PBKDF2_ITERATIONS = 100_000

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
])
const IV = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
const W = new Uint32Array(64)

function compress(state: Uint32Array, block: Uint8Array, off: number) {
  for (let i = 0; i < 16; i++) {
    const j = off + i * 4
    W[i] = (block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3]
  }
  for (let i = 16; i < 64; i++) {
    const a = W[i - 15], b = W[i - 2]
    const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)
    const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10)
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0
  }
  let a = state[0], b = state[1], c = state[2], d = state[3], e = state[4], f = state[5], g = state[6], h = state[7]
  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
    const ch = (e & f) ^ (~e & g)
    const t1 = (h + S1 + ch + K[i] + W[i]) | 0
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
    const mj = (a & b) ^ (a & c) ^ (b & c)
    const t2 = (S0 + mj) | 0
    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
  }
  state[0] += a; state[1] += b; state[2] += c; state[3] += d
  state[4] += e; state[5] += f; state[6] += g; state[7] += h
}

export function sha256(data: Uint8Array): Uint8Array {
  const len = data.length
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6)
  padded.set(data)
  padded[len] = 0x80
  const bits = len * 8
  const dv = new DataView(padded.buffer)
  dv.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32))
  dv.setUint32(padded.length - 4, bits >>> 0)
  const st = new Uint32Array(IV)
  for (let off = 0; off < padded.length; off += 64) compress(st, padded, off)
  const out = new Uint8Array(32)
  const ov = new DataView(out.buffer)
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, st[i])
  return out
}

function concat(a: Uint8Array, b: Uint8Array) {
  const o = new Uint8Array(a.length + b.length)
  o.set(a)
  o.set(b, a.length)
  return o
}

function pbkdf2Js(password: Uint8Array, salt: Uint8Array, iterations: number): Uint8Array {
  let key = password.length > 64 ? sha256(password) : password
  const k = new Uint8Array(64)
  k.set(key)
  key = k
  const ipad = key.map((x) => x ^ 0x36)
  const opad = key.map((x) => x ^ 0x5c)
  const hmac = (msg: Uint8Array) => sha256(concat(opad, sha256(concat(ipad, msg))))
  // dkLen = 32 → บล็อกเดียว
  let u = hmac(concat(salt, new Uint8Array([0, 0, 0, 1])))
  const t = u.slice()
  for (let i = 1; i < iterations; i++) {
    u = hmac(u)
    for (let j = 0; j < 32; j++) t[j] ^= u[j]
  }
  return t
}

const enc = new TextEncoder()
export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
export const fromHex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)))

export function randomSalt(): string {
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return toHex(b)
}

export async function hashPassword(password: string, saltHex: string, opts: { forceJs?: boolean } = {}): Promise<string> {
  const pw = enc.encode(password)
  const salt = fromHex(saltHex)
  const subtle = globalThis.crypto?.subtle
  if (subtle && !opts.forceJs) {
    const key = await subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveBits'])
    const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256)
    return toHex(new Uint8Array(bits))
  }
  return toHex(pbkdf2Js(pw, salt, PBKDF2_ITERATIONS))
}

/** เทียบแบบเวลาคงที่ */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}
