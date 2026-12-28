#!/bin/sh
# Run locally on the authorized Ilhama VPS. No external ports or Render credentials.
set -eu
umask 077
ROOT=/opt/ilhama
GATEWAY="$ROOT/repo/tools/ilhama-gateway"
test -f "$GATEWAY/VpsStage.Dockerfile"
for name in ilhama-db ilhama-game ilhama-login; do
  test "$(docker inspect -f '{{.State.Running}}' "$name")" = true || { echo "Container not running: $name"; exit 1; }
done
docker network inspect ilhama-net >/dev/null
if ! docker container inspect ilhama-web-stage >/dev/null 2>&1; then
  test -e "$ROOT/web-stage.env" || {
    printf 'ILHAMA_VPS_MODE=1\nPUBLIC_ORIGIN=https://ilhama-vps.invalid\nGAME_HOST=ilhama-game\nLOGIN_HOST=ilhama-login\nPORT=10000\nGATEWAY_TOKEN=%s\n' "$(openssl rand -hex 32)" > "$ROOT/web-stage.env"
  }
  chmod 600 "$ROOT/web-stage.env"
  # Build from a minimal context, never include secret env files.
  TEMP=$(mktemp -d)
  trap 'rm -rf "$TEMP"' EXIT HUP INT TERM
  cp "$GATEWAY/VpsStage.Dockerfile" "$GATEWAY/package.json" "$GATEWAY/server.cjs" "$GATEWAY/browser-files.cjs" "$TEMP/"
  # The temporary directory remains private; only non-secret build inputs are readable.
  chmod 0644 "$TEMP/VpsStage.Dockerfile" "$TEMP/package.json" "$TEMP/server.cjs" "$TEMP/browser-files.cjs"
  docker build -t ilhama-web-stage:local -f "$TEMP/VpsStage.Dockerfile" "$TEMP"
  docker run -d --name ilhama-web-stage --restart unless-stopped --network ilhama-net \
    --env-file "$ROOT/web-stage.env" --memory=192m --memory-swap=256m \
    --cap-drop=ALL --security-opt=no-new-privileges --read-only \
    --tmpfs /tmp:rw,noexec,nosuid,size=16m \
    -p 127.0.0.1:10000:10000 ilhama-web-stage:local
else
  echo "Private gateway already exists; leaving its configuration unchanged."
fi
i=0
while ! curl -fsS --max-time 3 http://127.0.0.1:10000/readyz; do
  i=$((i+1))
  test "$i" -lt 15 || { echo "Gateway not ready; inspect docker logs --tail 30 ilhama-web-stage"; exit 1; }
  sleep 2
done
printf '\n'
curl -fsS --max-time 3 http://127.0.0.1:10000/diagnostics
printf '\n'
