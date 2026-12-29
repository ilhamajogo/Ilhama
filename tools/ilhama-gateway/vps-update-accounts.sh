#!/bin/sh
# Replace only the local account web service, preserving the database and game.
# Explicit owner-run update, with a non-writing form regression test and rollback.
set -eu
umask 077
ROOT=/opt/ilhama
G=$ROOT/repo/tools/ilhama-gateway
W=$ROOT/vorvik-accounts
NAME=vorvik-accounts
CAND=vorvik-accounts-formcheck
OLD=vorvik-accounts-before-update
IMAGE=vorvik-accounts:formfix-v1
test "$(id -u)" = 0
test -s "$W/db.env"
test "$(docker inspect -f '{{.State.Running}}' "$NAME")" = true
exec 8>"$W/lock"
flock -n 8 || { echo "Account update already running"; exit 1; }
exists(){ docker container inspect "$1" >/dev/null 2>&1; }
if exists "$OLD" || exists "$CAND"; then
  echo "An earlier update container exists; inspect before retrying."
  exit 1
fi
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
  rm -rf "$T"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
install -d -m 0700 "$T/build"
install -m 0644 "$G/vps-accounts.php" "$T/build/vps-accounts.php"
install -m 0644 "$G/VpsAccounts.Dockerfile" "$T/build/Dockerfile"
docker build -t "$IMAGE" "$T/build"
run(){
  docker run -d --name "$1" --network ilhama-net --env-file "$W/db.env" \
    --user 33:33 --read-only --cap-drop ALL --security-opt no-new-privileges \
    --memory 192m --memory-swap 256m --pids-limit 32 --tmpfs /tmp:rw,noexec,nosuid,size=32m,mode=1777 \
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
echo "VORVIK ACCOUNT FORM FIX OK"
echo "Reopen the signup page to obtain a new session; no existing accounts have been changed."
