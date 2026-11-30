import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['nubtung-mark.png', 'nubtung-logo.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Nubtung นับตังค์',
        short_name: 'Nubtung',
        description: 'แอปจดรายรับรายจ่ายง่าย ๆ แค่ 3 วินาที ให้น้องกระรอกช่วยนับทุกบาท',
        lang: 'th',
        theme_color: '#E8862E',
        background_color: '#FFFBF2',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // ไฟล์แอป + ไฟล์ภาษา OCR (tessdata) + worker ของ tesseract
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}', 'tessdata/*.gz'],
        globIgnores: ['tesseract/tesseract-core-*.js'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // core wasm ของ tesseract: เครื่องหนึ่งใช้แค่ไฟล์เดียว จึง cache ตอนใช้ครั้งแรก
            urlPattern: ({ url }) => url.pathname.startsWith('/tesseract/'),
            handler: 'CacheFirst',
            options: { cacheName: 'tesseract-core', expiration: { maxEntries: 6 } },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  worker: { format: 'es' },
})
