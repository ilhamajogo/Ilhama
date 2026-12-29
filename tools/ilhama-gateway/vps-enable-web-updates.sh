#!/bin/sh
# One explicit owner-run installation. Future timer updates use only fixed controllers.
set -eu
umask 077
ROOT=/opt/ilhama
G=$ROOT/repo/tools/ilhama-gateway
W=$ROOT/vorvik-accounts
STATE=$ROOT/vps-deploy
test "$(id -u)" = 0 || { echo "Run from the authorized VPS root console."; exit 1; }
# The public beta installer creates this marker using touch: zero bytes is valid.
test -f "$W/active" || { echo "Public account activation marker missing."; exit 1; }
test -s "$STATE/image-id" || { echo "Gateway image marker missing."; exit 1; }
test -s "$W/db.env" || { echo "Account configuration missing."; exit 1; }
for n in ilhama-web-stage vorvik-accounts ilhama-game ilhama-login ilhama-db; do
  test "$(docker inspect -f '{{.State.Running}}' "$n")" = true || { echo "Service not running: $n"; exit 1; }
done
echo "VorviK web updater preflight OK"
for f in vps-deploy-gateway.sh vps-deploy-accounts.sh; do sh -n "$G/$f"; done
# Preserve the working controller; do not fetch and execute future controller versions.
if ! test -f "$STATE/controller.pre-web-updates"; then
  install -m 0700 /usr/local/sbin/ilhama-vps-deploy "$STATE/controller.pre-web-updates"
fi
if ! test -s "$W/runtime-image"; then
  docker inspect -f '{{.Image}}' vorvik-accounts > "$W/runtime-image"
fi
systemctl stop ilhama-vps-deploy.timer
if systemctl is-active --quiet vorvik-accounts-deploy.timer; then systemctl stop vorvik-accounts-deploy.timer; fi
exec 9>"$STATE/deploy.lock"
flock 9
install -o root -g root -m 0700 "$G/vps-deploy-gateway.sh" /usr/local/sbin/ilhama-vps-deploy
install -o root -g root -m 0700 "$G/vps-deploy-accounts.sh" /usr/local/sbin/vorvik-accounts-deploy
flock -u 9
cat > /etc/systemd/system/vorvik-accounts-deploy.service <<'UNIT'
[Unit]
Description=VorviK account portal published release update
After=docker.service network-online.target
Requires=docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/vorvik-accounts-deploy
TimeoutStartSec=180
UMask=0077
UNIT
cat > /etc/systemd/system/vorvik-accounts-deploy.timer <<'UNIT'
[Unit]
Description=Check explicitly published VorviK account portal releases
[Timer]
OnBootSec=3min
OnUnitActiveSec=3min
[Install]
WantedBy=timers.target
UNIT
chmod 0644 /etc/systemd/system/vorvik-accounts-deploy.*
systemctl daemon-reload
# Perform the first publication synchronously. Preserve old runtime on failed checks.
if ! systemctl start ilhama-vps-deploy.service; then
  install -m 0700 "$STATE/controller.pre-web-updates" /usr/local/sbin/ilhama-vps-deploy
  systemctl start ilhama-vps-deploy.timer
  echo "Web controller validation failed; previous controller restored."
  exit 1
fi
systemctl enable --now ilhama-vps-deploy.timer
if ! systemctl start vorvik-accounts-deploy.service; then
  echo "Portal controller validation failed; existing account service retained. Web timer remains enabled."
  exit 1
fi
systemctl enable --now vorvik-accounts-deploy.timer
test -s "$STATE/web-fingerprint"
test -s "$W/applied-blob"
systemctl is-active ilhama-vps-deploy.timer vorvik-accounts-deploy.timer
echo "VORVIK WEB AUTO UPDATE ACTIVE"
