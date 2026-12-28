# VorviK — account and character flow

## User flow
1. Email and password, or create an account.
2. List the account's characters; create a new character by name and vocation if desired.
3. Enter the single central city, then access hunts, quests, bosses and PvP through the native game.
4. Character progress, equipment, loot and gameplay remain authoritative in Canary/MariaDB.

## Initial private test
The native client, HTTPS and gateway are already installed. Public signup remains intentionally disabled; the fixed VPS deployment controller also checks this. Before exposing registration, validate the exact login-server image, the database schema and the actual map's town table. The upstream source supports Argon2id, but the running login-server image's behavior is not yet established. No SHA-1 fallback should be used for new accounts.

Run once with the authorized VPS owner:
```sh
git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-first-player.sh
```
The script lists towns and privileged account count, selects a verified temporary town (the official sample town ID 8 if present, or the only valid town), creates one isolated ordinary test account and one level-8 knight using the original sample parameters, and checks the native HTTP login response. The native first-login scripts provide initial equipment. If the login does not accept Argon2id or return the character, the generated account is removed. No existing accounts are modified. Credentials never appear in output and remain in a mode-0600 local file. This is not proof of native gameplay or of the future custom city's spawn. If no town can be chosen safely, the script stops without creating an account.

## Public account service requirements
- Use the same accounts and players tables, no independent password database.
- Registration must use strong salted hashes supported by both actual native services, rate limiting, duplicate-email protection, parameterized SQL, verification/recovery flows and CSRF protections.
- Do not make pre-existing privileged/sample accounts reachable until they are reviewed and secured by the owner.
- Character creation must be scoped to the authenticated account, validate names and vocation IDs (1 Sorcerer, 2 Druid, 3 Paladin, 4 Knight, 9 Monk), use the verified starting town and apply a reviewed initial progression profile. Native first-login logic remains authoritative.
- Test native client login, selection, creation, spawn, movement, combat, saving and relogin before public release.
- The current deployment controller publishes only gateway JS, not a database-writing account service. Such a service will need its own explicit installation, narrowly scoped DB permissions and a reviewed publication mechanism.
