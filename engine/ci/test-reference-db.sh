#!/usr/bin/env bash
set -euo pipefail
# Run only against the ephemeral CI database, never a real account database.
readonly REV='fc9157b919405ecde6f30e471255be4e2746884e'
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git init -q "$work/source"
git -C "$work/source" remote add origin https://github.com/nekiro/TFS-1.5-Downgrades.git
git -C "$work/source" fetch --depth=1 origin "$REV"
git -C "$work/source" checkout --detach FETCH_HEAD
test "$(git -C "$work/source" rev-parse HEAD)" = "$REV"
: "${MYSQL_PWD:?Set the disposable CI password}"
sql=(mariadb --protocol=TCP --host=127.0.0.1 --port=3306 --user=ilhama_test --batch --skip-column-names ilhama_test)
# Assert a fresh schema before importing the reference project's own schema.
test "$("${sql[@]}" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")" = "0"
"${sql[@]}" < "$work/source/schema.sql"
test "$("${sql[@]}" -e 'SELECT COUNT(*) FROM accounts')" = "0"
test "$("${sql[@]}" -e 'SELECT COUNT(*) FROM players')" = "0"
test "$("${sql[@]}" -e 'SELECT COUNT(*) FROM player_items')" = "0"
test "$("${sql[@]}" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")" -ge 27
echo "Reference schema initialized; accounts, characters and player items are empty."
