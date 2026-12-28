#!/bin/sh
# One-time, explicitly authorized installation; run on the VPS, not via timer.
set -eu
umask 077
ROOT=/opt/ilhama
STATE=$ROOT/vps-deploy
REPO=$ROOT/repo
G=$REPO/tools/ilhama-gateway
test "$(id -u)" = 0
test -f "$STATE/image-id"
test -f "$STATE/applied"
test -f "$ROOT/web-stage.env"
test "$(docker inspect -f '{{.State.Running}}' ilhama-web-stage)" = true
test "$(git -C "$REPO" remote get-url origin)" = https://github.com/ilhamajogo/Ilhama.git
test "$(df -Pk "$ROOT" | awk 'NR==2{print $4}')" -ge 5242880 || { echo "Need at least 5 GiB free disk"; exit 1; }
curl -fsS --max-time 15 https://vorvik.duckdns.org/healthz >/dev/null
# Build from explicitly selected non-secret files. Never copy .git or env files.
TEMP=$(mktemp -d)
trap 'rm -rf "$TEMP"' EXIT
install -d "$TEMP/tools/ilhama-gateway/bundle"
for f in package.json server.cjs browser-files.cjs install-client.cjs install-client.py install-assets.py central-assets.js native-world.js prepare-ui-assets.cjs; do
  install -m 0644 "$G/$f" "$TEMP/tools/ilhama-gateway/$f"
done
for f in ilhama-browser-test.zip ilhama-browser-test.zip.sha256; do
  install -m 0644 "$G/bundle/$f" "$TEMP/tools/ilhama-gateway/bundle/$f"
done
for f in file_00000000d33c920e817b7936e24b77eb.png file_00000000ecac920e92eef8b9e265eed3.png; do
  install -m 0644 "$REPO/$f" "$TEMP/$f"
done
install -m 0644 "$G/VpsClient.Dockerfile" "$TEMP/Dockerfile"
docker build --progress=plain -t ilhama-web-client:local "$TEMP"
NEW=$(docker image inspect -f '{{.Id}}' ilhama-web-client:local)
# Validate the new image before stopping the existing gateway.
docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --memory 128m --entrypoint node "$NEW" -e "const f=require('/app/browser-files.cjs');if(!f.entry()||!f.graphicsReady())process.exit(1)"
# Suspend polling for the controlled change of the fixed runtime.
systemctl stop ilhama-vps-deploy.timer
# Wait for a running update to finish instead of interrupting it.
exec 9>"$STATE/deploy.lock"
flock 9
cp "$STATE/image-id" "$TEMP/old-image"
cp "$STATE/applied" "$TEMP/old-applied"
cp "$ROOT/web-stage.env" "$TEMP/old-env"
# The prior controller only fetches two JS files. Client assets live in the fixed image.
printf '%s\n' "$NEW" > "$STATE/image-id"
sed 's|^PUBLIC_ORIGIN=.*|PUBLIC_ORIGIN=https://vorvik.duckdns.org|' "$TEMP/old-env" > "$ROOT/web-stage.env"
chmod 0600 "$ROOT/web-stage.env"
rm -f "$STATE/applied" "$STATE/rejected"
flock -u 9
# Force the fixed controller to reapply the published gateway with the new image.
if ! systemctl start ilhama-vps-deploy.service; then
  cp "$TEMP/old-image" "$STATE/image-id"
  cp "$TEMP/old-applied" "$STATE/applied"
  cp "$TEMP/old-env" "$ROOT/web-stage.env"
  systemctl start ilhama-vps-deploy.timer
  echo "Client activation failed; previous gateway retained"
  exit 1
fi
systemctl start ilhama-vps-deploy.timer
curl -fsS --max-time 10 https://vorvik.duckdns.org/diagnostics
printf '\n'
echo "Client installation complete; verify graphicsInstalled and clientInstalled."
