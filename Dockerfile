# ---------- build ----------
FROM node:lts-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# ดาวน์โหลดไฟล์ภาษา OCR (tha+eng) และคัดลอก core ของ tesseract ไว้ใน public/
RUN node scripts/fetch-tessdata.mjs
RUN npm run build

# ---------- run ----------
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
