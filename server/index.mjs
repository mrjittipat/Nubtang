import http from 'node:http'
import crypto from 'node:crypto'
import nodemailer from 'nodemailer'

const PORT = Number(process.env.PORT || 3001)
const GMAIL_USER = (process.env.GMAIL_USER || '').trim()
const GMAIL_APP_PASSWORD = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')
const OTP_TTL_MS = 5 * 60 * 1000 // 5 นาที
const RESEND_COOLDOWN_MS = 45 * 1000 // 45 วินาที
const MAX_ATTEMPTS = 5
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const smtpConfigured = Boolean(GMAIL_USER && GMAIL_APP_PASSWORD)

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: GMAIL_USER,
        pass: GMAIL_APP_PASSWORD,
      },
    })
  : null

/** @type {Map<string, { hash: string, salt: string, expiresAt: number, sentAt: number, attempts: number }>} */
const otpStore = new Map()

function hashOtp(code, salt) {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex')
}

function timingSafeHexEqual(a, b) {
  const bufA = Buffer.from(a, 'hex')
  const bufB = Buffer.from(b, 'hex')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function cleanupExpired() {
  const now = Date.now()
  for (const [key, entry] of otpStore.entries()) {
    if (entry.expiresAt <= now) otpStore.delete(key)
  }
}

setInterval(cleanupExpired, 60 * 1000).unref()

function sendJson(res, status, data) {
  const body = JSON.stringify(data)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    let bytes = 0
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > 16 * 1024) {
        reject(new Error('PAYLOAD_TOO_LARGE'))
        req.destroy()
        return
      }
      raw += chunk
    })
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        reject(new Error('INVALID_JSON'))
      }
    })
    req.on('error', reject)
  })
}

function getEmailCopy(purpose, otp) {
  if (purpose === 'register') {
    return {
      subject: `[Nubtung] รหัส OTP ยืนยันอีเมลสมัครสมาชิกคือ ${otp}`,
      subtitle: 'รหัส OTP สำหรับยืนยันอีเมลสมัครสมาชิก',
      text: `รหัส OTP สำหรับยืนยันอีเมลสมัครสมาชิก Nubtung นับตังค์ ของคุณคือ: ${otp}\nรหัสนี้มีอายุ 5 นาที หากคุณไม่ได้สมัครสมาชิก สามารถละเว้นอีเมลนี้ได้`,
      desc: 'กรอกรหัส 6 หลักนี้ในหน้าสมัครสมาชิกของแอป Nubtung เพื่อยืนยันว่าอีเมลนี้เป็นของคุณจริง',
      footer: 'หากคุณไม่ได้เป็นผู้สมัครสมาชิก สามารถละเว้นอีเมลฉบับนี้ได้อย่างปลอดภัย',
    }
  }
  return {
    subject: `[Nubtung] รหัส OTP รีเซ็ตรหัสผ่านของคุณคือ ${otp}`,
    subtitle: 'รหัส OTP สำหรับรีเซ็ตรหัสผ่าน',
    text: `รหัส OTP สำหรับรีเซ็ตรหัสผ่าน Nubtung นับตังค์ ของคุณคือ: ${otp}\nรหัสนี้มีอายุ 5 นาที หากคุณไม่ได้ขอรีเซ็ตรหัสผ่าน สามารถละเว้นอีเมลนี้ได้`,
    desc: 'กรอกรหัส 6 หลักนี้ในหน้าลืมรหัสผ่านของแอป Nubtung',
    footer: 'หากคุณไม่ได้เป็นผู้ขอรีเซ็ตรหัสผ่าน สามารถละเว้นอีเมลฉบับนี้ได้อย่างปลอดภัย',
  }
}

function buildEmailHtml(otp, copy) {
  return `
    <div style="font-family:'IBM Plex Sans Thai',Tahoma,Arial,sans-serif;background:#FFFBF2;padding:32px 16px;color:#4A2511;">
      <div style="max-width:440px;margin:0 auto;background:#FFFFFF;border:1px solid #EADAC2;border-radius:20px;padding:28px 24px;text-align:center;">
        <div style="font-size:22px;font-weight:700;color:#4A2511;margin-bottom:4px;">Nubtung นับตังค์</div>
        <div style="font-size:14px;color:#7C5D43;margin-bottom:24px;">${copy.subtitle}</div>
        <div style="background:#FFF5DF;border:2px dashed #E8862E;border-radius:16px;padding:18px 16px;margin-bottom:20px;">
          <div style="font-size:34px;font-weight:700;letter-spacing:10px;color:#4A2511;font-family:monospace;">${otp}</div>
        </div>
        <p style="font-size:14px;line-height:1.6;color:#5A3A22;margin:0 0 12px;">
          ${copy.desc}<br/>
          รหัสนี้มีอายุการใช้งาน <strong>5 นาที</strong>
        </p>
        <p style="font-size:12px;color:#8E7259;margin:0;">
          ${copy.footer}
        </p>
      </div>
    </div>
  `
}

function normalizePurpose(raw) {
  return raw === 'register' ? 'register' : 'reset'
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, smtpConfigured })
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/request-otp') {
    try {
      const body = await readJsonBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      const purpose = normalizePurpose(body.purpose)
      const storeKey = `${purpose}:${email}`
      if (!EMAIL_RE.test(email)) {
        return sendJson(res, 400, { ok: false, error: 'รูปแบบอีเมลไม่ถูกต้อง' })
      }

      const now = Date.now()
      const existing = otpStore.get(storeKey)
      if (existing && now - existing.sentAt < RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.sentAt)) / 1000)
        return sendJson(res, 429, {
          ok: false,
          error: `กรุณารออีก ${retryAfter} วินาทีก่อนขอรหัสใหม่`,
          retryAfter,
        })
      }

      const otp = String(crypto.randomInt(100000, 1000000))
      const salt = crypto.randomBytes(16).toString('hex')
      const hash = hashOtp(otp, salt)
      const copy = getEmailCopy(purpose, otp)

      if (transporter) {
        try {
          await transporter.sendMail({
            from: `"Nubtung นับตังค์" <${GMAIL_USER}>`,
            to: email,
            subject: copy.subject,
            text: copy.text,
            html: buildEmailHtml(otp, copy),
          })
        } catch (err) {
          console.error('[otp-api] Failed to send email:', err?.message || err)
          return sendJson(res, 502, {
            ok: false,
            error: 'ส่งอีเมลไม่สำเร็จ กรุณาตรวจสอบค่า GMAIL_USER และ GMAIL_APP_PASSWORD ในไฟล์ .env',
          })
        }

        otpStore.set(storeKey, {
          hash,
          salt,
          expiresAt: now + OTP_TTL_MS,
          sentAt: now,
          attempts: 0,
        })

        return sendJson(res, 200, {
          ok: true,
          mode: 'email',
          expiresIn: Math.floor(OTP_TTL_MS / 1000),
          cooldown: Math.floor(RESEND_COOLDOWN_MS / 1000),
        })
      }

      // โหมดทดสอบเมื่อยังไม่ได้ตั้งค่า Gmail App Password ใน .env
      otpStore.set(storeKey, {
        hash,
        salt,
        expiresAt: now + OTP_TTL_MS,
        sentAt: now,
        attempts: 0,
      })

      return sendJson(res, 200, {
        ok: true,
        mode: 'demo',
        demoCode: otp,
        expiresIn: Math.floor(OTP_TTL_MS / 1000),
        cooldown: Math.floor(RESEND_COOLDOWN_MS / 1000),
      })
    } catch (err) {
      const msg = err?.message === 'PAYLOAD_TOO_LARGE' ? 'ข้อมูลมีขนาดใหญ่เกินไป' : 'ข้อมูลคำขอไม่ถูกต้อง'
      return sendJson(res, 400, { ok: false, error: msg })
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/verify-otp') {
    try {
      const body = await readJsonBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      const purpose = normalizePurpose(body.purpose)
      const storeKey = `${purpose}:${email}`
      const code = String(body.code || '').replace(/\D/g, '')

      if (!EMAIL_RE.test(email) || code.length !== 6) {
        return sendJson(res, 400, { ok: false, error: 'กรุณากรอกรหัส OTP 6 หลักให้ครบ' })
      }

      const entry = otpStore.get(storeKey)
      if (!entry) {
        return sendJson(res, 400, { ok: false, error: 'ไม่พบรหัส OTP หรือรหัสถูกใช้งานแล้ว กรุณาขอรหัสใหม่' })
      }

      if (Date.now() > entry.expiresAt) {
        otpStore.delete(storeKey)
        return sendJson(res, 400, { ok: false, error: 'รหัส OTP หมดอายุแล้ว กรุณาขอรหัสใหม่' })
      }

      if (entry.attempts >= MAX_ATTEMPTS) {
        otpStore.delete(storeKey)
        return sendJson(res, 429, { ok: false, error: 'กรอกรหัสผิดเกินจำนวนครั้งที่กำหนด กรุณาขอรหัสใหม่' })
      }

      const candidate = hashOtp(code, entry.salt)
      if (!timingSafeHexEqual(candidate, entry.hash)) {
        entry.attempts += 1
        const left = MAX_ATTEMPTS - entry.attempts
        if (left <= 0) {
          otpStore.delete(storeKey)
          return sendJson(res, 429, { ok: false, error: 'กรอกรหัสผิดเกินกำหนด กรุณาขอรหัส OTP ใหม่' })
        }
        return sendJson(res, 400, { ok: false, error: `รหัส OTP ไม่ถูกต้อง (เหลือโอกาสอีก ${left} ครั้ง)` })
      }

      otpStore.delete(storeKey)
      return sendJson(res, 200, { ok: true })
    } catch {
      return sendJson(res, 400, { ok: false, error: 'ข้อมูลคำขอไม่ถูกต้อง' })
    }
  }

  return sendJson(res, 404, { ok: false, error: 'Not found' })
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[otp-api] listening on :${PORT} (gmail smtp: ${smtpConfigured ? 'enabled' : 'demo mode'})`)
})
