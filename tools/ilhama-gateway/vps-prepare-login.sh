#!/bin/sh
# Build official pinned login code and validate it beside the current login.
# No change to the live login, game, reverse proxy, or public registration.
set -eu
umask 077
ROOT=/opt/ilhama
WORK=$ROOT/login-candidate
REF=9fd9ad894b5a894b7e204003af8c2ea24cbf77d0
NAME=vorvik-login-candidate
test "$(id -u)" = 0
for svc in ilhama-db ilhama-game ilhama-login ilhama-web-stage; do
  test "$(docker inspect -f '{{.State.Running}}' "$svc")" = true
done
test "$(df -Pk "$ROOT" | awk 'NR==2{print $4}')" -ge 5242880 || { echo "Need at least 5 GiB free disk"; exit 1; }
install -d -m 0700 "$WORK"
exec 9>"$WORK/lock"
flock -n 9 || exit 1
sql(){
  printf '%s\n' "$1" | docker exec -i ilhama-db sh -c 'export MYSQL_PWD="$MARIADB_PASSWORD"; exec mariadb --batch --skip-column-names -u "$MARIADB_USER" "$MARIADB_DATABASE"'
}
test "$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('accounts','players','account_sessions');")" = 3
test "$(sql "SELECT CHARACTER_MAXIMUM_LENGTH FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='accounts' AND column_name='password';")" -ge 128
# Backup before the additive authenticator schema migration from upstream documentation.
if ! test -s "$WORK/before-login.sql.gz"; then
  docker exec ilhama-db sh -c 'export MYSQL_PWD="$MARIADB_PASSWORD"; exec mariadb-dump --single-transaction --quick -u "$MARIADB_USER" "$MARIADB_DATABASE"' > "$WORK/before-login.sql.tmp"
  test -s "$WORK/before-login.sql.tmp"
  gzip -c "$WORK/before-login.sql.tmp" > "$WORK/before-login.sql.gz.tmp"
  gzip -t "$WORK/before-login.sql.gz.tmp"
  mv "$WORK/before-login.sql.gz.tmp" "$WORK/before-login.sql.gz"
  rm "$WORK/before-login.sql.tmp"
fi
sql 'CREATE TABLE IF NOT EXISTS account_authenticators (
  account_id int unsigned NOT NULL,
  secret_encrypted varchar(512) NOT NULL,
  last_used_step bigint unsigned DEFAULT NULL,
  failed_attempts smallint unsigned NOT NULL DEFAULT 0,
  blocked_until bigint unsigned NOT NULL DEFAULT 0,
  enabled_at bigint unsigned NOT NULL,
  PRIMARY KEY (account_id),
  CONSTRAINT account_authenticators_account_fk FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;' >/dev/null
IMAGE=vorvik-login:source-$REF
if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  SOURCE=$WORK/source
  if ! test -d "$SOURCE/.git"; then
    git init "$SOURCE"
    git -C "$SOURCE" remote add origin https://github.com/opentibiabr/login-server.git
  fi
  test "$(git -C "$SOURCE" remote get-url origin)" = https://github.com/opentibiabr/login-server.git
  git -C "$SOURCE" -c core.hooksPath=/dev/null fetch --depth 1 origin "$REF"
  git -C "$SOURCE" -c core.hooksPath=/dev/null checkout --detach "$REF"
  test "$(git -C "$SOURCE" rev-parse HEAD)" = "$REF"
  test -z "$(git -C "$SOURCE" status --porcelain --untracked-files=no)"
  install -d -m 0700 "$WORK/build"
  # Compile in a constrained temporary container, with no database credentials.
  docker run --rm --memory 900m --memory-swap 1500m --cpus 1 \
    --cap-drop ALL --security-opt no-new-privileges \
    -e CGO_ENABLED=0 -e GOMAXPROCS=1 -e GOGC=50 -e GOMEMLIMIT=650MiB \
    --mount "type=bind,source=$SOURCE,target=/src,readonly" \
    --mount "type=bind,source=$WORK/build,target=/out" \
    -w /src golang:1.22-alpine go build -p 1 -ldflags '-s -w' -o /out/login-server ./src/
  test -s "$WORK/build/login-server"
  chmod 0755 "$WORK/build/login-server"
  printf 'FROM alpine:3.22\nCOPY login-server /usr/local/bin/login-server\nUSER 65534:65534\nENTRYPOINT ["/usr/local/bin/login-server"]\n' > "$WORK/build/Dockerfile"
  docker build -t "$IMAGE" "$WORK/build"
fi
# Candidate configuration reflects the real world name but requires session authentication.
# The live Canary is not changed; this checks HTTP login only.
install -d -m 0755 "$WORK/config"
docker exec ilhama-game sh -c 'grep -E "^(serverName|worldType)[[:space:]]*=" /canary/config.lua' > "$WORK/config/config.lua"
grep -q '^serverName' "$WORK/config/config.lua"
printf 'authType = "session"\n' >> "$WORK/config/config.lua"
chmod 0644 "$WORK/config/config.lua"
if ! test -f "$WORK/authenticator.key"; then
  openssl rand -base64 32 > "$WORK/authenticator.key"
fi
# Credentials are never included in command-line arguments or printed.
grep -vE '^(SERVER_PATH|AUTHENTICATOR_ENCRYPTION_KEY|LOGIN_PASSWORD_HASH_CONCURRENCY|LOGIN_PASSWORD_REHASH|ENV_LOG_FILE|VOCATIONS)=' "$ROOT/login.env" > "$WORK/candidate.env"
printf 'SERVER_PATH=/config\nAUTHENTICATOR_ENCRYPTION_KEY=%s\nLOGIN_PASSWORD_HASH_CONCURRENCY=1\nLOGIN_PASSWORD_REHASH=false\nENV_LOG_FILE=/tmp/login.log\nVOCATIONS=None,Sorcerer,Druid,Paladin,Knight,Master Sorcerer,Elder Druid,Royal Paladin,Elite Knight,Monk,Exalted Monk\n' "$(cat "$WORK/authenticator.key")" >> "$WORK/candidate.env"
if docker container inspect "$NAME" >/dev/null 2>&1; then
  docker rm -f "$NAME" >/dev/null
fi
cleanup(){ docker rm -f "$NAME" >/dev/null 2>&1 || :; }
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
docker run -d --name "$NAME" --network ilhama-net --env-file "$WORK/candidate.env" \
  --memory 320m --memory-swap 400m --pids-limit 64 --cap-drop ALL \
  --security-opt no-new-privileges --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --mount "type=bind,source=$WORK/config,target=/config,readonly" "$IMAGE" >/dev/null
i=0
while ! docker exec ilhama-web-stage node -e 'fetch("http://vorvik-login-candidate:8088/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({type:"cacheinfo"}),signal:AbortSignal.timeout(2500)}).then(r=>{if(!r.ok&&r.status!==501)process.exitCode=1}).catch(()=>{process.exitCode=1})'; do
  i=$((i+1)); test "$i" -lt 12 || { echo "Candidate not ready; inspect administrator logs locally"; exit 1; }
  sleep 2
done
VORVIK_TEST_CANDIDATE=1 sh "$ROOT/repo/tools/ilhama-gateway/vps-first-player.sh"
printf '%s\n' "$REF" > "$WORK/validated"
echo "VORVIK LOGIN CANDIDATE OK"
echo "Live login and Canary remain unchanged. Next step: coordinated session-mode activation."
