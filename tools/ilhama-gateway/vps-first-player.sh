#!/bin/sh
# One-time owner-authorized private gameplay test. Never prints credentials.
set -eu
umask 077
ROOT=/opt/ilhama
PRIVATE=$ROOT/vorvik-first-player.env
LOGIN_HOST=ilhama-login
if test "${VORVIK_TEST_CANDIDATE:-0}" = 1; then
  LOGIN_HOST=vorvik-login-candidate
fi
test "$(id -u)" = 0
for name in ilhama-db ilhama-game ilhama-login ilhama-web-stage; do
  test "$(docker inspect -f '{{.State.Running}}' "$name")" = true
done
exec 9>"$ROOT/first-player.lock"
flock -n 9 || { echo "Another account test is running"; exit 1; }
if test "$LOGIN_HOST" = ilhama-login && test -e "$PRIVATE"; then
  echo "Private test account already provisioned. Credentials remain in $PRIVATE."
  exit 0
fi
sql(){
  printf '%s\n' "$1" | docker exec -i ilhama-db sh -c 'export MYSQL_PWD="$MARIADB_PASSWORD"; exec mariadb --batch --skip-column-names -u "$MARIADB_USER" "$MARIADB_DATABASE"'
}
echo "Checking current game settings (no secrets):"
docker exec ilhama-game sh -c 'grep -E "^(mapName|dataPackDirectory|authType|passwordType)[[:space:]]*=" /canary/config.lua'
echo "Towns registered in the actual database:"
sql 'SELECT id,name,posx,posy,posz FROM towns ORDER BY id;'
echo "Privileged accounts present (count only):"
sql 'SELECT COUNT(*) FROM accounts WHERE type > 1;'
# Canary's distributed sample characters use town 8. Only use it if it actually exists.
# In a one-town test map, use that verified town. Otherwise require an explicit town ID.
TOWN=$(sql 'SELECT id FROM towns WHERE id=8 AND posx>0 AND posy>0 AND posz BETWEEN 0 AND 15;')
if test -n "${1:-}"; then
  case "$1" in *[!0-9]*|'') echo "Invalid town ID"; exit 1;; esac
  TOWN=$(sql "SELECT id FROM towns WHERE id=$1 AND posx>0 AND posy>0 AND posz BETWEEN 0 AND 15;")
elif test -z "$TOWN"; then
  TOWN=$(sql 'SELECT IF(COUNT(*)=1,MIN(id),NULL) FROM towns WHERE posx>0 AND posy>0 AND posz BETWEEN 0 AND 15;')
fi
case "$TOWN" in *[!0-9]*|'') echo "No unambiguous starting town. No account created."; exit 1;; esac
echo "Temporary starting town ID: $TOWN"
ID=$(openssl rand -hex 12)
ACCOUNT=probe_$ID
EMAIL=$ID@vorvik.example.invalid
CHAR="Vorvik Teste $(printf %s "$ID" | cut -c1-12 | tr '0123456789' 'ghijklmnop')"
PASS=$(openssl rand -hex 24)
# Argon2id, never fall back to unsalted SHA-1.
HASH=$(printf %s "$PASS" | docker run --rm -i --network none --read-only --cap-drop ALL \
  --security-opt no-new-privileges --memory 192m --pids-limit 32 \
  php:8.3-cli php -r '$p=stream_get_contents(STDIN); if(!defined("PASSWORD_ARGON2ID"))exit(1); echo password_hash($p,PASSWORD_ARGON2ID,["memory_cost"=>65536,"time_cost"=>3,"threads"=>1]);')
printf '%s' "$HASH" | grep -Eq '^\$argon2id\$v=19\$m=65536,t=3,p=1\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$' || { echo "Unsupported secure hash; no account created."; exit 1; }
test "$(sql "SELECT COUNT(*) FROM accounts WHERE name='$ACCOUNT' OR email='$EMAIL';")" = 0
cleanup(){
  rc=$?
  trap - EXIT HUP INT TERM
  # Only this generated account can be removed. Never touch existing accounts.
  if ! sql "START TRANSACTION; DELETE s FROM account_sessions s JOIN accounts a ON s.account_id=a.id WHERE a.name='$ACCOUNT' AND a.email='$EMAIL' AND a.type=1; DELETE FROM accounts WHERE name='$ACCOUNT' AND email='$EMAIL' AND type=1; COMMIT;" >/dev/null; then
      echo "Temporary-account cleanup needs administrator review."
  fi
  rm -f "$PRIVATE.tmp"
  echo "Private account test did not complete."
  test "$rc" -ne 0 || rc=1
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
sql "START TRANSACTION; INSERT INTO accounts (name,email,password,type,creation) VALUES ('$ACCOUNT','$EMAIL','$HASH',1,UNIX_TIMESTAMP()); SET @newid=LAST_INSERT_ID(); INSERT INTO players (name,group_id,account_id,level,vocation,health,healthmax,experience,lookbody,lookfeet,lookhead,looklegs,looktype,mana,manamax,town_id,conditions,cap,sex) VALUES ('$CHAR',1,@newid,8,4,185,185,4200,113,115,95,39,129,90,90,$TOWN,'',470,1); COMMIT;" >/dev/null
# The installed native HTTP login must accept the secure hash AND list this character.
# Credentials are sent through stdin, never included in command arguments or output.
if ! printf '%s\n%s\n%s\n' "$EMAIL" "$PASS" "$CHAR" | docker exec -i -e VORVIK_LOGIN_TEST_HOST="$LOGIN_HOST" ilhama-web-stage node -e '
const fs=require("node:fs");
const [email,password,character]=fs.readFileSync(0,"utf8").trimEnd().split("\n");
fetch("http://"+process.env.VORVIK_LOGIN_TEST_HOST+":8088/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"login",email,password}),signal:AbortSignal.timeout(10000)})
.then(async r=>{const j=await r.json();if(r.ok&&j.playdata?.characters?.some(c=>c.name===character)&&typeof j.session?.sessionkey==="string"&&j.session.sessionkey.length>0){console.log("Native login accepted Argon2id and returned the test character.");}else{console.error("Native login compatibility test failed: HTTP "+r.status+", code "+(Number.isInteger(j.errorCode)?j.errorCode:"unknown"));process.exitCode=1;}})
.catch(()=>{console.error("Native login test unavailable");process.exitCode=1;});'; then
  echo "No insecure password fallback. Check login-server version compatibility."
  exit 1
fi
# Candidate tests leave no accounts or sessions behind.
if test "$LOGIN_HOST" = vorvik-login-candidate; then
  sql "START TRANSACTION; DELETE s FROM account_sessions s JOIN accounts a ON s.account_id=a.id WHERE a.name='$ACCOUNT' AND a.email='$EMAIL' AND a.type=1; DELETE FROM accounts WHERE name='$ACCOUNT' AND email='$EMAIL' AND type=1; COMMIT;" >/dev/null
  trap - EXIT HUP INT TERM
  echo "Candidate login passed. Temporary account removed. Live services unchanged."
  exit 0
fi
# This file is local to the VPS, not committed, not sent to the browser.
printf 'EMAIL=%s\nPASSWORD=%s\nCHARACTER=%s\n' "$EMAIL" "$PASS" "$CHAR" > "$PRIVATE.tmp"
chmod 0600 "$PRIVATE.tmp"
mv "$PRIVATE.tmp" "$PRIVATE"
trap - EXIT HUP INT TERM
echo "Private test account created and validated: $CHAR"
echo "Credentials saved privately in $PRIVATE. Do not share them or send screenshots."
echo "Browser gameplay and final spawn still require manual validation. Public signup remains disabled."
