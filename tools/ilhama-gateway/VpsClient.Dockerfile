# Build the client assets separately from the fixed gateway runtime.
FROM node:22-bookworm-slim AS assets
RUN apt-get update && apt-get install -y --no-install-recommends python3 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /repo/tools/ilhama-gateway
COPY tools/ilhama-gateway/package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund
COPY tools/ilhama-gateway/ ./
COPY file_00000000d33c920e817b7936e24b77eb.png file_00000000ecac920e92eef8b9e265eed3.png /repo/
ENV ILHAMA_VPS_MODE=1 ILHAMA_CLIENT_ORIGIN=https://vorvik.duckdns.org
# Same pinned, checksum-verified asset archive accepted by the existing installer.
ENV CLIENT_ASSETS_URL=https://github.com/dudantas/tibia-client/releases/download/15.25.0a00a0/tibia-client-15.25.0a00a0.zip
ENV CLIENT_ASSETS_SHA256=264361a161a7f7261fa08c4c3558939d209ae0cf14c860d456a4b90d4c49c943
RUN npm run build && python3 -c "import json; assert json.load(open('client-dist/ilhama-assets-manifest.json'))['ready']" && chmod -R a+rX client-dist
FROM ilhama-web-stage:local
COPY --from=assets /repo/tools/ilhama-gateway/client-dist /app/client-dist
USER node
RUN node -e "const f=require('./browser-files.cjs');if(!f.entry()||!f.graphicsReady())process.exit(1)"
