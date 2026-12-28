#!/bin/sh
# Run once after reviewing this commit with the VPS owner.
set -eu
umask 077
test "$(id -u)" = 0
ROOT=/opt/ilhama
SOURCE=$ROOT/repo/tools/ilhama-gateway
STATE=$ROOT/vps-deploy
install -d -m 0700 "$STATE" "$STATE/releases"
test -f "$ROOT/web-stage.env"
test "$(docker inspect -f '{{.State.Running}}' ilhama-web-stage)" = true
# The first installed, known working image becomes the fixed runtime.
if ! test -f "$STATE/image-id"; then
  docker inspect -f '{{.Image}}' ilhama-web-stage > "$STATE/image-id"
fi
# Do not permit updates from GitHub to replace this controller automatically.
if ! test -f /usr/local/sbin/ilhama-vps-deploy; then
  sh -n "$SOURCE/vps-deploy-gateway.sh"
  install -o root -g root -m 0700 "$SOURCE/vps-deploy-gateway.sh" /usr/local/sbin/ilhama-vps-deploy
fi
cat > /etc/systemd/system/ilhama-vps-deploy.service <<'UNIT'
[Unit]
Description=Ilhama private gateway release update
After=docker.service network-online.target
Requires=docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/ilhama-vps-deploy
TimeoutStartSec=180
UMask=0077
UNIT
cat > /etc/systemd/system/ilhama-vps-deploy.timer <<'UNIT'
[Unit]
Description=Check explicitly published Ilhama VPS gateway releases
[Timer]
OnBootSec=2min
OnUnitActiveSec=3min
Unit=ilhama-vps-deploy.service
[Install]
WantedBy=timers.target
UNIT
chmod 0644 /etc/systemd/system/ilhama-vps-deploy.service /etc/systemd/system/ilhama-vps-deploy.timer
systemctl daemon-reload
# Enable polling only after the first explicit release passes all checks.
systemctl start ilhama-vps-deploy.service
systemctl enable --now ilhama-vps-deploy.timer
systemctl is-active ilhama-vps-deploy.timer
cat "$STATE/applied"
curl -fsS --max-time 3 http://127.0.0.1:10000/diagnostics
printf '\n'
