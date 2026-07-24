FROM node:20-alpine

WORKDIR /app

# Install dependencies first (cached layer, only reinstalls if package*.json changes)
COPY package*.json ./
RUN npm install --production --no-audit --no-fund

# Copy the rest of the app
COPY . .

EXPOSE 3000

ENV PORT=3000

CMD ["node", "server.js"]
