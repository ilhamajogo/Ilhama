#!/usr/bin/env bash
set -euo pipefail
readonly REV='fc9157b919405ecde6f30e471255be4e2746884e'
root="$(pwd)"
work="$(mktemp -d)"
tfs_pid=''
web_pid=''
cleanup() {
  if [ -n "$web_pid" ]; then kill "$web_pid" 2>/dev/null || true; fi
  if [ -n "$tfs_pid" ]; then kill "$tfs_pid" 2>/dev/null || true; fi
  rm -rf "$work"
}
trap cleanup EXIT
git init -q "$work/source"
git -C "$work/source" remote add origin https://github.com/nekiro/TFS-1.5-Downgrades.git
git -C "$work/source" fetch --depth=1 origin "$REV"
git -C "$work/source" checkout --detach FETCH_HEAD
test "$(git -C "$work/source" rev-parse HEAD)" = "$REV"
sed -i 's/-Werror //g; s/INTERPROCEDURAL_OPTIMIZATION True/INTERPROCEDURAL_OPTIMIZATION False/' "$work/source/CMakeLists.txt"
python3 "$root/engine/runtime/install_lab_depot.py" "$work/source"
cmake -S "$work/source" -B "$work/build" -DCMAKE_BUILD_TYPE=Release -DUSE_LUAJIT=ON -DSKIP_GIT=ON
cmake --build "$work/build" --target tfs --parallel 2
test -x "$work/build/tfs"
cd "$work/source"
export MYSQL_PWD=ci_disposable_user_only
sql=(mariadb --protocol=TCP --host=127.0.0.1 --port=3306 --user=ilhama_test --batch --skip-column-names ilhama_test)
test "$("${sql[@]}" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")" = 0
"${sql[@]}" < schema.sql
# Original city and hunt test floors replace the reference map. No RAR content or live database.
rm -rf data/world
python3 "$root/engine/runtime/test_world.py"
python3 "$root/engine/runtime/generate_world.py" data/items/items.otb data/world
cp config.lua.dist config.lua
cat >> config.lua <<'LUA'

ip = "127.0.0.1"
bindOnlyGlobalAddress = true
loginProtocolPort = 17171
gameProtocolPort = 17172
statusProtocolPort = 17173
mysqlHost = "127.0.0.1"
mysqlPort = 3306
mysqlUser = "ilhama_test"
mysqlPass = "ci_disposable_user_only"
mysqlDatabase = "ilhama_test"
mysqlSock = ""
mapName = "ilhama-world"
mapAuthor = "Ilhama"
serverName = "Ilhama Lab"
worldType = "no-pvp"
maxPlayers = 20
startupDatabaseOptimization = false
-- Freeze native minute clock in CI; test exact 720 and zero thresholds.
staminaSystem = false
LUA
umask 077
mkdir -p data/scripts/ilhama_lab
cp "$root/engine/runtime/lab_movement.lua" data/scripts/ilhama_lab/movement.lua
cp "$root/engine/runtime/lab_party.lua" data/scripts/ilhama_lab/party.lua
cp "$root/engine/runtime/lab_mossling.xml" data/monster/monsters/ilhama_lab_mossling.xml
python3 "$root/engine/runtime/install_lab_monster.py" data/monster/monsters.xml
python3 "$root/engine/runtime/install_lab_stamina.py" "$work/source"
openssl genrsa -traditional -out key.pem 1024
"$work/build/tfs" > "$work/tfs.log" 2>&1 &
tfs_pid=$!
cd "$root"
PORT=18080 TFS_STATUS_HOST=127.0.0.1 TFS_STATUS_PORT=17173 node server/index.js > "$work/web.log" 2>&1 &
web_pid=$!
ready=0
for attempt in $(seq 1 18); do
  if ! kill -0 "$tfs_pid" 2>/dev/null || ! kill -0 "$web_pid" 2>/dev/null; then break; fi
  if curl -fsS --max-time 6 http://127.0.0.1:18080/api/engine/status > "$work/status.json" && \
    node -e 'const s=JSON.parse(require("fs").readFileSync(process.argv[1]));if(s.state!=="online"||s.protocol!=="8.60"||s.players!==0||s.capacity!==20)process.exit(1);console.log(s)' "$work/status.json"; then
      ready=1
      break
  fi
  sleep 5
done
tail -n 100 "$work/tfs.log"
cat "$work/web.log"
test "$ready" = 1
test "$("${sql[@]}" -e 'SELECT COUNT(*) FROM accounts')" = 0
test "$("${sql[@]}" -e 'SELECT COUNT(*) FROM players')" = 0
echo "PASS: real TFS -> HTTP gateway -> zero players; original city and separated hunts."

# Create one ordinary player only after the empty-world checks passed.
export ILHAMA_LAB_PASSWORD="$(openssl rand -hex 16)"
"${sql[@]}" -e "INSERT INTO accounts (id,name,password) VALUES (1,'ilhama_lab',SHA1('$ILHAMA_LAB_PASSWORD')); INSERT INTO players (id,name,account_id,level,vocation,experience,health,healthmax,mana,manamax,posx,posy,posz,town_id,stamina,lastlogin,skill_fist) VALUES (1,'Ilhama Lab Adventurer',1,8,4,4200,100,185,35,35,280,280,7,1,720,1,75);"
"${sql[@]}" -e "INSERT INTO accounts (id,name,password) VALUES (2,'ilhama_lab_two',SHA1('$ILHAMA_LAB_PASSWORD')); INSERT INTO players (id,name,account_id,level,vocation,experience,health,healthmax,mana,manamax,posx,posy,posz,town_id,stamina,lastlogin,skill_fist) VALUES (2,'Ilhama Lab Partner',2,8,2,4200,185,185,35,35,281,280,7,1,720,1,75);"
node "$root/engine/runtime/test-player.mjs" "$work/source" || { tail -n 100 "$work/tfs.log"; exit 1; }
unset ILHAMA_LAB_PASSWORD

# Verify native persistence after the final deposit. The only earned coin must
# exist in depot rows, never simultaneously in the player's inventory.
test "$("${sql[@]}" -e 'SELECT COALESCE(SUM(count),0) FROM player_depotitems WHERE player_id=1 AND itemtype=2148')" = 1
test "$("${sql[@]}" -e 'SELECT COALESCE(SUM(count),0) FROM player_items WHERE player_id=1 AND itemtype=2148')" = 0
echo "PASS: earned coin saved once in native MariaDB depot."

# Verify the second native character received and saved real experience.
test "$("${sql[@]}" -e 'SELECT COUNT(*) FROM players WHERE id=2 AND experience>4200 AND posx=281 AND posy=280 AND posz=7')" = 1
echo "PASS: second native player saved earned XP and returned to town."
