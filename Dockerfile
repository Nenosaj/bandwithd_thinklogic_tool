FROM node:24-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f

WORKDIR /app

# Install dependencies first (cached layer, only reinstalls if package*.json changes)
COPY package.json package-lock.json ./
RUN apk upgrade --no-cache \
    && npm ci --omit=dev --no-audit --no-fund \
    && rm -rf /root/.npm /usr/local/lib/node_modules /opt/yarn* \
       /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg

# Copy the rest of the app
COPY server.js report-lib.js ./
COPY roster.example.json ./roster.json

EXPOSE 3000

ENV PORT=3000

CMD ["node", "server.js"]
