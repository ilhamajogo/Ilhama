# Private connectivity stage only; no graphics or public HTTPS endpoint yet.
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN chmod 0755 /app && chmod 0644 /app/package.json
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY server.cjs browser-files.cjs ./
RUN chmod 0644 /app/server.cjs /app/browser-files.cjs
USER node
RUN node --check server.cjs && node --check browser-files.cjs && node -e "require('ws'); require('./browser-files.cjs')"
ENV NODE_ENV=production
EXPOSE 10000
CMD ["node","server.cjs"]
