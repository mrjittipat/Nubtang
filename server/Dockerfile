FROM node:lts-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY index.mjs ./
EXPOSE 3001
CMD ["node", "index.mjs"]
