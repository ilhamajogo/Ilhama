#!/bin/sh
# Installed once as a fixed, root-owned local deployment controller.
# Never execute shell scripts, Dockerfiles or workflows fetched by the timer.
set -eu
umask 077
ROOT=/opt/ilhama
REPO=$ROOT/repo
STATE=$ROOT/vps-deploy
NAME=ilhama-web-stage
BACKUP=ilhama-web-stage-rollback
BRANCH=ilhama-vps-deploy
REF=refs/remotes/origin/$BRANCH
exec 9>"$STATE/deploy.lock"
flock -n 9 || exit 0
test "$(git -C "$REPO" remote get-url origin)" = https://github.com/ilhamajogo/Ilhama.git
IMAGE=$(cat "$STATE/image-id")
case "$IMAGE" in sha256:*) ;; *) exit 1;; esac
docker image inspect "$IMAGE" >/dev/null
exists(){ docker container inspect "$1" >/dev/null 2>&1; }
# Recover interrupted replacement, without touching the game, login or DB.
if exists "$BACKUP"; then
  if exists "$NAME"; then docker rm -f "$NAME" >/dev/null; fi
  docker rename "$BACKUP" "$NAME"
  docker start "$NAME" >/dev/null
fi
test "$(docker inspect -f '{{.State.Running}}' "$NAME")" = true
for svc in ilhama-db ilhama-game ilhama-login; do
  test "$(docker inspect -f '{{.State.Running}}' "$svc")" = true
done
# Fetch only; no checkout and no execution of files in the repository on the host.
git -c core.hooksPath=/dev/null -C "$REPO" fetch --no-tags origin "refs/heads/$BRANCH:$REF"
REV=$(git -C "$REPO" rev-parse "$REF")
case "$REV" in *[!0-9a-f]*|'') exit 1;; esac
test "$(printf %s "$REV" | wc -c)" -eq 40
if test -f "$STATE/applied" && test "$(cat "$STATE/applied")" = "$REV"; then
  echo "Ilhama gateway already at $REV"
  exit 0
fi
# A failed revision will not interrupt the service again until a new release.
if test -f "$STATE/rejected" && test "$(cat "$STATE/rejected")" = "$REV"; then
  echo "Rejected gateway revision $REV; publish a corrected revision."
  exit 0
fi
DIR=$STATE/releases/$REV
install -d -m 0755 "$DIR"
for f in server.cjs browser-files.cjs; do
  object="$REV:tools/ilhama-gateway/$f"
  size=$(git -C "$REPO" cat-file -s "$object")
  test "$size" -gt 0 && test "$size" -le 1048576
  git -C "$REPO" show "$object" > "$DIR/$f.tmp"
  chmod 0644 "$DIR/$f.tmp"
  mv "$DIR/$f.tmp" "$DIR/$f"
done
# Fixed image and dependencies, no rebuild or host shell execution from a release.
for f in server.cjs browser-files.cjs; do
  if ! docker run --rm --network none --read-only --user node --cap-drop ALL \
    --security-opt no-new-privileges --memory 96m --pids-limit 32 \
    --mount "type=bind,source=$DIR/$f,target=/app/$f,readonly" \
    --entrypoint node "$IMAGE" --check "/app/$f"; then
    printf '%s\n' "$REV" > "$STATE/rejected"
    exit 1
  fi
done
rollback(){
  rc=$?
  trap - EXIT HUP INT TERM
  if exists "$BACKUP"; then
    if exists "$NAME"; then docker rm -f "$NAME" >/dev/null; fi
    docker rename "$BACKUP" "$NAME"
    docker start "$NAME" >/dev/null
  elif exists "$NAME"; then
    docker start "$NAME" >/dev/null 2>&1 || :
  fi
  printf '%s\n' "$REV" > "$STATE/rejected"
  echo "Gateway update failed; previous version restored: $REV"
  test "$rc" -ne 0 || rc=1
  exit "$rc"
}
trap rollback EXIT
trap 'exit 1' HUP INT TERM
docker stop -t 10 "$NAME" >/dev/null
docker rename "$NAME" "$BACKUP"
docker run -d --name "$NAME" --network ilhama-net --env-file "$ROOT/web-stage.env" \
  --user node --memory=192m --memory-swap=256m --pids-limit 64 \
  --cap-drop=ALL --security-opt=no-new-privileges --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=16m -p 127.0.0.1:10000:10000 \
  --mount "type=bind,source=$DIR/server.cjs,target=/app/server.cjs,readonly" \
  --mount "type=bind,source=$DIR/browser-files.cjs,target=/app/browser-files.cjs,readonly" \
  "$IMAGE" >/dev/null
ok=0
i=0
while test "$i" -lt 20; do
  i=$((i+1))
  result=$(curl -fsS --max-time 3 http://127.0.0.1:10000/diagnostics 2>/dev/null || :)
  if printf '%s' "$result" | grep -q '"gateway":true' &&
     printf '%s' "$result" | grep -q '"gameTcp":true' &&
     printf '%s' "$result" | grep -q '"loginTcp":true' &&
     printf '%s' "$result" | grep -q '"loginHttp":true' &&
     printf '%s' "$result" | grep -q '"protectedAccessConfigured":true'; then
    # Local signup is served by the separate account service through Caddy.
    login=$(curl -s --max-time 3 -o /dev/null -w '%{http_code}' -X POST -d '{}' http://127.0.0.1:10000/login || :)
    reg=$(curl -s --max-time 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:10000/register || :)
    if grep -qx 'VORVIK_PUBLIC_ACCOUNTS=1' "$ROOT/web-stage.env"; then
      play=$(curl -s --max-time 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:10000/play || :)
      if printf '%s' "$result" | grep -q '"publicAccounts":true' && test "$login" = 200 -o "$login" = 400 -o "$login" = 501; then
        if test "$play" = 302 && test "$reg" = 503; then ok=1; break; fi
      fi
    elif test "$login" = 403 && test "$reg" = 503; then ok=1; break; fi
  fi
  sleep 2
done
test "$ok" = 1
docker update --restart unless-stopped "$NAME" >/dev/null
docker rm "$BACKUP" >/dev/null
trap - EXIT HUP INT TERM
printf '%s\n' "$REV" > "$STATE/applied.tmp"
mv "$STATE/applied.tmp" "$STATE/applied"
rm -f "$STATE/rejected"
echo "Ilhama private gateway updated: $REV"
printf '%s\n' "$result"
