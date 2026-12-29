#!/bin/sh
# Explicit owner-run public beta activation. No database port or game port exposed.
set -eu
umask 077
ROOT=/opt/ilhama
G=$ROOT/repo/tools/ilhama-gateway
STATE=$ROOT/vps-deploy
W=$ROOT/vorvik-accounts
test "$(id -u)" = 0
test -s "$ROOT/login-candidate/activated"
test "$(docker inspect -f '{{.State.Running}}' ilhama-game)" = true
docker exec ilhama-game sh -c 'grep -Fx '\''authType = "session"'\'' /canary/config.lua' >/dev/null
install -d -m 0700 "$W"
exec 8>"$W/lock"
flock -n 8 || exit 1
if test -f "$W/active"; then echo "Public beta already enabled"; exit 0; fi
test "$(df -Pk "$ROOT" | awk 'NR==2{print $4}')" -ge 2097152
# Dedicated DB credential; no global privileges and no mutation of existing accounts.
if ! test -s "$W/db.env"; then
  printf 'VORVIK_DB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > "$W/db.env"
fi
PASS=$(sed -n 's/^VORVIK_DB_PASSWORD=//p' "$W/db.env")
printf '%s' "$PASS" | grep -Eq '^[a-f0-9]{64}$'
{
  printf "CREATE USER IF NOT EXISTS 'vorvik_web'@'%%' IDENTIFIED BY '%s';\n" "$PASS"
  printf "ALTER USER 'vorvik_web'@'%%' IDENTIFIED BY '%s';\n" "$PASS"
  cat <<'SQL'
GRANT SELECT (id,email,type), INSERT (name,email,password,type,creation) ON ilhama.accounts TO 'vorvik_web'@'%';
GRANT SELECT (id,name,level,vocation,account_id,group_id,deletion), INSERT (name,group_id,account_id,level,vocation,health,healthmax,experience,lookbody,lookfeet,lookhead,looklegs,looktype,mana,manamax,town_id,conditions,cap,sex) ON ilhama.players TO 'vorvik_web'@'%';
GRANT SELECT (id,account_id,expires) ON ilhama.account_sessions TO 'vorvik_web'@'%';
GRANT SELECT (id,posx,posy,posz) ON ilhama.towns TO 'vorvik_web'@'%';
SQL
} | docker exec -i ilhama-db sh -c 'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec mariadb -uroot'
install -d -m 0700 "$W/build"
install -m 0644 "$G/vps-accounts.php" "$W/build/vps-accounts.php"
install -m 0644 "$G/VpsAccounts.Dockerfile" "$W/build/Dockerfile"
docker build -t vorvik-accounts:beta "$W/build"
if docker container inspect vorvik-accounts >/dev/null 2>&1; then docker rm -f vorvik-accounts >/dev/null; fi
docker run -d --name vorvik-accounts --network ilhama-net --env-file "$W/db.env" \
  --user 33:33 --read-only --cap-drop ALL --security-opt no-new-privileges \
  --memory 192m --memory-swap 256m --pids-limit 32 --tmpfs /tmp:rw,noexec,nosuid,size=32m,mode=1777 \
  -p 127.0.0.1:10001:8080 vorvik-accounts:beta >/dev/null
i=0
until curl -fsS --max-time 3 http://127.0.0.1:10001/account/health >/dev/null; do i=$((i+1)); test "$i" -lt 12; sleep 1; done
curl -fsS --max-time 5 http://127.0.0.1:10001/register | grep -q 'Criar conta'
docker exec vorvik-accounts php -r '$d=new PDO("mysql:host=ilhama-db;dbname=ilhama","vorvik_web",getenv("VORVIK_DB_PASSWORD"));if(!$d->query("SELECT id FROM towns WHERE id=8")->fetchColumn())exit(1);'
# Keep configuration backups. Change the fixed local controller only with this explicit command.
cp /etc/caddy/Caddyfile "$W/Caddyfile.before"
cp "$ROOT/web-stage.env" "$W/web-stage.env.before"
cp /usr/local/sbin/ilhama-vps-deploy "$W/controller.before"
cp "$STATE/applied" "$W/applied.before"
sh -n "$G/vps-deploy-gateway.sh"
systemctl stop ilhama-vps-deploy.timer
rollback(){
  rc=$?
  trap - EXIT HUP INT TERM
  cp "$W/Caddyfile.before" /etc/caddy/Caddyfile
  systemctl reload caddy || :
  cp "$W/web-stage.env.before" "$ROOT/web-stage.env"
  install -m 0700 "$W/controller.before" /usr/local/sbin/ilhama-vps-deploy
  rm -f "$STATE/applied" "$STATE/rejected"
  systemctl start ilhama-vps-deploy.service || :
  systemctl start ilhama-vps-deploy.timer || :
  docker rm -f vorvik-accounts >/dev/null 2>&1 || :
  echo "Public beta activation failed; rollback attempted."
  test "$rc" -ne 0 || rc=1
  exit "$rc"
}
trap rollback EXIT
trap 'exit 1' HUP INT TERM
install -m 0700 "$G/vps-deploy-gateway.sh" /usr/local/sbin/ilhama-vps-deploy
grep -v '^VORVIK_PUBLIC_ACCOUNTS=' "$W/web-stage.env.before" > "$ROOT/web-stage.env"
printf 'VORVIK_PUBLIC_ACCOUNTS=1\n' >> "$ROOT/web-stage.env"
rm -f "$STATE/applied" "$STATE/rejected"
systemctl start ilhama-vps-deploy.service
curl -fsS http://127.0.0.1:10000/diagnostics | grep -q '"publicAccounts":true'
cat > /etc/caddy/Caddyfile <<'CADDY'
vorvik.duckdns.org {
  @accounts path /register /register/ /createaccount /account /account/*
  handle @accounts {
    reverse_proxy 127.0.0.1:10001
  }
  handle {
    reverse_proxy 127.0.0.1:10000
  }
}
CADDY
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy
curl -fsS --max-time 10 https://vorvik.duckdns.org/register | grep -q 'Criar conta'
test "$(curl -s --max-time 10 -o /dev/null -w '%{http_code}' https://vorvik.duckdns.org/play)" = 302
docker update --restart unless-stopped vorvik-accounts >/dev/null
touch "$W/active"
trap - EXIT HUP INT TERM
systemctl start ilhama-vps-deploy.timer
echo "VORVIK PUBLIC BETA ACTIVE"
echo "Public signup page and client available; real registration and gameplay must be tested."
