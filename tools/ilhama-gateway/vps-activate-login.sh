#!/bin/sh
# Explicit owner-authorized activation of the verified login candidate.
# The gateway stays private. No changes to database credentials or player data.
set -eu
umask 077
ROOT=/opt/ilhama
WORK=$ROOT/login-candidate
REF=9fd9ad894b5a894b7e204003af8c2ea24cbf77d0
IMAGE=vorvik-login:source-$REF
OLD=ilhama-login-before-session
test "$(id -u)" = 0
test "$(cat "$WORK/validated")" = "$REF"
test -s "$WORK/candidate.env"
test -s "$WORK/config/config.lua"
test -s "$WORK/before-login.sql.gz"
gzip -t "$WORK/before-login.sql.gz"
docker image inspect "$IMAGE" >/dev/null
if test -f "$WORK/activated"; then
  echo "Login activation already recorded; check diagnostics."
  curl -fsS --max-time 5 http://127.0.0.1:10000/diagnostics
  exit 0
fi
for svc in ilhama-db ilhama-game ilhama-login ilhama-web-stage; do
  test "$(docker inspect -f '{{.State.Running}}' "$svc")" = true
done
if docker container inspect "$OLD" >/dev/null 2>&1; then
  echo "Prior rollback container exists; administrator review required."
  exit 1
fi
test ! -e "$ROOT/vorvik-first-player.env" || { echo "Existing private test credentials; review before activation."; exit 1; }
exec 8>"$WORK/lock"
flock -n 8 || exit 1
sql(){
  printf '%s\n' "$1" | docker exec -i ilhama-db sh -c 'export MYSQL_PWD="$MARIADB_PASSWORD"; exec mariadb --batch --skip-column-names -u "$MARIADB_USER" "$MARIADB_DATABASE"'
}
test "$(sql 'SELECT COUNT(*) FROM players_online;')" = 0 || { echo "Players online; postpone activation."; exit 1; }
# Never print config.lua: it contains database credentials.
docker cp ilhama-game:/canary/config.lua "$WORK/game-config.before.lua"
chmod 0600 "$WORK/game-config.before.lua"
test "$(grep -Ec '^authType[[:space:]]*=' "$WORK/game-config.before.lua")" = 1
grep -Eq '^authType[[:space:]]*=[[:space:]]*"password"' "$WORK/game-config.before.lua"
sed -E 's/^authType[[:space:]]*=.*/authType = "session"/' "$WORK/game-config.before.lua" > "$WORK/game-config.session.lua"
grep -Fx 'authType = "session"' "$WORK/game-config.session.lua" >/dev/null
# Match the candidate world name and ensure the test account is not an administrator.
docker exec ilhama-game sh -c 'grep -E "^(serverName|worldType)[[:space:]]*=" /canary/config.lua' > "$WORK/world-current.txt"
grep -E '^(serverName|worldType)[[:space:]]*=' "$WORK/config/config.lua" > "$WORK/world-candidate.txt"
cmp -s "$WORK/world-current.txt" "$WORK/world-candidate.txt"
# Pause automatic gateway changes during the coordinated restart.
systemctl stop ilhama-vps-deploy.timer
exec 9>"$ROOT/vps-deploy/deploy.lock"
flock 9
game_changed=0
login_changed=0
exists(){ docker container inspect "$1" >/dev/null 2>&1; }
rollback(){
  rc=$?
  trap - EXIT HUP INT TERM
  echo "Activation failed; restoring previous services."
  if test "$login_changed" = 1; then
    if exists "$OLD"; then
      if exists ilhama-login; then docker rm -f ilhama-login >/dev/null || :; fi
      docker rename "$OLD" ilhama-login || :
    fi
    docker start ilhama-login >/dev/null || :
  fi
  if test "$game_changed" = 1; then
    docker stop -t 30 ilhama-game >/dev/null 2>&1 || :
    docker cp "$WORK/game-config.before.lua" ilhama-game:/canary/config.lua || :
    docker start ilhama-game >/dev/null || :
  fi
  flock -u 9
  systemctl start ilhama-vps-deploy.timer || :
  echo "Rollback attempted; verify diagnostics before another activation."
  test "$rc" -ne 0 || rc=1
  exit "$rc"
}
trap rollback EXIT
trap 'exit 1' HUP INT TERM
# Keep the old container for rollback; no ports published.
login_changed=1
docker stop -t 10 ilhama-login >/dev/null
docker rename ilhama-login "$OLD"
# Restart the existing game container, not a new image or map.
game_changed=1
docker stop -t 30 ilhama-game >/dev/null
docker cp "$WORK/game-config.session.lua" ilhama-game:/canary/config.lua
docker start ilhama-game >/dev/null
docker run -d --name ilhama-login --network ilhama-net --env-file "$WORK/candidate.env" \
  --memory 320m --memory-swap 400m --pids-limit 64 --cap-drop ALL \
  --security-opt no-new-privileges --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --mount "type=bind,source=$WORK/config,target=/config,readonly" "$IMAGE" >/dev/null
i=0
while :; do
  result=$(curl -fsS --max-time 4 http://127.0.0.1:10000/diagnostics 2>/dev/null || :)
  if printf '%s' "$result" | grep -q '"gameTcp":true' &&
     printf '%s' "$result" | grep -q '"loginTcp":true' &&
     printf '%s' "$result" | grep -q '"loginHttp":true'; then break; fi
  i=$((i+1)); test "$i" -lt 35 || exit 1
  sleep 2
done
docker exec ilhama-game sh -c 'grep -Fx '\''authType = "session"'\'' /canary/config.lua' >/dev/null
# Test the real new login endpoint, keep only the ordinary test account if successful.
sh "$ROOT/repo/tools/ilhama-gateway/vps-first-player.sh"
test -s "$ROOT/vorvik-first-player.env"
docker update --restart unless-stopped ilhama-login >/dev/null
docker update --restart no "$OLD" >/dev/null
# A successful native HTTP login is NOT yet proof of an actual game connection.
printf '%s\n' "$REF" > "$WORK/activated"
trap - EXIT HUP INT TERM
flock -u 9
systemctl start ilhama-vps-deploy.timer
echo "VORVIK LOGIN ACTIVE"
curl -fsS --max-time 5 http://127.0.0.1:10000/diagnostics
printf '\n'
echo "Next: actual browser gameplay validation and public account service."
