#!/bin/sh
# Fixed local controller: only the PHP router is fetched, never host scripts or Dockerfiles.
# The existing account runtime is pinned and runs without root or extra privileges.
set -eu
umask 077
ROOT=/opt/ilhama
REPO=$ROOT/repo
STATE=$ROOT/vps-deploy
W=$ROOT/vorvik-accounts
REF=refs/remotes/origin/ilhama-vps-deploy
NAME=vorvik-accounts
CAND=vorvik-accounts-formcheck
OLD=vorvik-accounts-before-update
IMAGE=$(cat "$W/runtime-image")
case "$IMAGE" in sha256:*) ;; *) exit 1;; esac
docker image inspect "$IMAGE" >/dev/null
test "$(id -u)" = 0
test -s "$W/db.env"
exec 9>"$STATE/deploy.lock"
flock -n 9 || exit 0
exec 8>"$W/lock"
flock -n 8 || exit 0
test "$(git -C "$REPO" remote get-url origin)" = https://github.com/ilhamajogo/Ilhama.git
exists(){ docker container inspect "$1" >/dev/null 2>&1; }
if exists "$CAND"; then docker rm -f "$CAND" >/dev/null; fi
if exists "$OLD"; then
  if exists "$NAME"; then docker rm -f "$NAME" >/dev/null; fi
  docker rename "$OLD" "$NAME"
  docker start "$NAME" >/dev/null
fi
test "$(docker inspect -f '{{.State.Running}}' "$NAME")" = true
git -c core.hooksPath=/dev/null -C "$REPO" fetch --no-tags origin "refs/heads/ilhama-vps-deploy:$REF"
REV=$(git -C "$REPO" rev-parse "$REF")
case "$REV" in *[!0-9a-f]*|'') exit 1;; esac
test "$(printf %s "$REV" | wc -c)" -eq 40
OBJECT="$REV:tools/ilhama-gateway/vps-accounts.php"
BLOB=$(git -C "$REPO" rev-parse "$OBJECT")
case "$BLOB" in *[!0-9a-f]*|'') exit 1;; esac
test "$(printf %s "$BLOB" | wc -c)" -eq 40
if test -f "$W/applied-blob" && test "$(cat "$W/applied-blob")" = "$BLOB"; then
  echo "VorviK account portal unchanged."
  exit 0
fi
if test -f "$W/rejected-blob" && test "$(cat "$W/rejected-blob")" = "$BLOB"; then exit 0; fi
DIR=$W/releases/$BLOB
install -d -m 0755 "$DIR"
SIZE=$(git -C "$REPO" cat-file -s "$OBJECT")
test "$SIZE" -gt 0 && test "$SIZE" -le 1048576
git -C "$REPO" show "$OBJECT" > "$DIR/router.php.tmp"
chmod 0644 "$DIR/router.php.tmp"
mv "$DIR/router.php.tmp" "$DIR/router.php"
T=$(mktemp -d "$W/check.XXXXXX")
changed=0
cleanup(){
  rc=$?
  trap - EXIT HUP INT TERM
  if exists "$CAND"; then docker rm -f "$CAND" >/dev/null || :; fi
  if test "$changed" = 1; then
    if exists "$OLD"; then
      if exists "$NAME"; then docker rm -f "$NAME" >/dev/null || :; fi
      docker rename "$OLD" "$NAME" || :
    fi
    docker start "$NAME" >/dev/null || :
    echo "Account update failed; previous service restored if possible."
  fi
  if test "$rc" != 0; then printf '%s\n' "$BLOB" > "$W/rejected-blob"; fi
  rm -rf "$T"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
  --memory 96m --pids-limit 32 --user 33:33 \
  --mount "type=bind,source=$DIR/router.php,target=/app/router.php,readonly" \
  --entrypoint php "$IMAGE" -l /app/router.php
run(){
  docker run -d --name "$1" --network ilhama-net --env-file "$W/db.env" \
    --user 33:33 --read-only --cap-drop ALL --security-opt no-new-privileges \
    --memory 192m --memory-swap 256m --pids-limit 32 --tmpfs /tmp:rw,noexec,nosuid,size=32m,mode=1777 \
    --mount "type=bind,source=$DIR/router.php,target=/app/router.php,readonly" \
    -p "127.0.0.1:$2:8080" "$IMAGE" >/dev/null
}
ready(){
  i=0
  until curl -fsS --max-time 3 "$1/account/health" 2>/dev/null | grep -q '"accounts":true'; do
    i=$((i+1)); test "$i" -lt 12 || return 1
    sleep 1
  done
}
formcheck(){
  base=$1
  curl -fsS --max-time 10 -D "$T/headers" -o "$T/form" "$base/register"
  cookie=$(sed -n 's/^[Ss]et-[Cc]ookie: \(__Host-vorvik-account=[^;]*\);.*/\1/p' "$T/headers" | head -n 1)
  csrf=$(sed -n 's/.*name="csrf" value="\([a-f0-9]*\)".*/\1/p' "$T/form" | head -n 1)
  test -n "$cookie"
  test "$(printf %s "$csrf" | wc -c)" = 64
  # Invalid email intentionally avoids creating an account or writing to the database.
  code=$(curl -sS --max-time 10 -o "$T/response" -w '%{http_code}' \
    -H "Cookie: $cookie" -H 'Origin: null' -H 'Sec-Fetch-Site: same-origin' \
    --data-urlencode "csrf=$csrf" --data 'email=invalid&password=invalid&repeat=invalid' "$base/register")
  test "$code" = 400
  grep -q 'Confira o e-mail' "$T/response"
  code=$(curl -sS --max-time 10 -o "$T/response" -w '%{http_code}' \
    -H "Cookie: $cookie" -H 'Origin: https://vorvik.duckdns.org' -H 'Sec-Fetch-Site: same-origin' \
    --data-urlencode "csrf=$csrf" --data 'email=invalid&password=invalid&repeat=invalid' "$base/register")
  test "$code" = 400
  grep -q 'Confira o e-mail' "$T/response"
  code=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' \
    -H "Cookie: $cookie" -H 'Origin: https://example.invalid' \
    --data-urlencode "csrf=$csrf" "$base/register")
  test "$code" = 403
  code=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' \
    -H "Cookie: $cookie" -H 'Origin: https://vorvik.duckdns.org' \
    --data 'csrf=invalid' "$base/register")
  test "$code" = 403
  echo "Form checks passed: same-origin and null-origin accepted with CSRF; foreign origin and bad CSRF rejected."
}
run "$CAND" 10002
ready http://127.0.0.1:10002
formcheck http://127.0.0.1:10002
docker rm -f "$CAND" >/dev/null
changed=1
docker stop -t 5 "$NAME" >/dev/null
docker rename "$NAME" "$OLD"
run "$NAME" 10001
ready http://127.0.0.1:10001
ready https://vorvik.duckdns.org
formcheck https://vorvik.duckdns.org
docker update --restart unless-stopped "$NAME" >/dev/null
changed=0
docker rm "$OLD" >/dev/null
printf '%s\n' "$BLOB" > "$W/applied-blob.tmp"
mv "$W/applied-blob.tmp" "$W/applied-blob"
rm -f "$W/rejected-blob"
echo "VorviK account portal updated: $REV"
echo "Browser portal sessions need to be reopened after a portal update."
