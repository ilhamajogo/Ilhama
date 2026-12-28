# Private connectivity stage only; no graphics or public HTTPS endpoint yet.
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY server.cjs browser-files.cjs ./
USER node
ENV NODE_ENV=production
EXPOSE 10000
CMD ["node","server.cjs"]
