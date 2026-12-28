FROM node:20-alpine

WORKDIR /app

# Install dependencies first (cached layer, only reinstalls if package*.json changes)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# Copy the rest of the app
COPY server.js report-lib.js ./
COPY roster.example.json ./roster.json

EXPOSE 3000

ENV PORT=3000

CMD ["node", "server.js"]
