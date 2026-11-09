import { defineConfig } from '@playwright/test'

// ตั้ง BASE_URL เพื่อทดสอบกับเซิร์ฟเวอร์ที่รันอยู่แล้ว เช่น BASE_URL=http://localhost:8080 npm run e2e
const external = process.env.BASE_URL

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: external ?? 'http://localhost:4173',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
  },
  webServer: external
    ? undefined
    : {
        command: 'npm run build && npx vite preview --port 4173 --strictPort',
        url: 'http://localhost:4173',
        reuseExistingServer: false,
        timeout: 180_000,
      },
})
