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

## Login upgrade candidate
The installed legacy image rejected Argon2id (HTTP 200, error 3). The reviewed upstream commit `9fd9ad894b5a894b7e204003af8c2ea24cbf77d0` supports Argon2id, requires session authentication and uses SHA-256 session identifiers, compatible with the inspected Canary repository source. Run `git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-prepare-login.sh`. This first makes a private database backup and adds the upstream authenticator table if absent, builds a resource-limited candidate from a pinned commit, runs it without public ports, and checks a temporary ordinary account. The test account and its sessions are removed after the test. The live game and login are not replaced. Candidate validation does not prove gameplay, and public registration stays disabled. If the candidate passes, coordinate the live login replacement and Canary session-mode change with rollback, review privileged sample accounts, and test the public registration service before publishing it. No email verification or mandatory second factor is required for ordinary players; administrator protections remain.

## Activate the validated login
After the VPS displays VORVIK LOGIN CANDIDATE OK, run `git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-activate-login.sh`. This requires no online players, backs up the real game configuration locally (contains secrets; never share), changes only authType to session, restarts the existing game container and replaces the login container with the validated image. It pauses gateway publication and attempts rollback on failure. The old login container is retained stopped. Public registration and the gateway key are unchanged; native browser entry still needs testing. The existing privileged account is not changed by this script; before any public access review its credentials and privileges. The test uses the verified temporary town ID 8 (Strongarm in the current database), not a finished custom city. The script is not a public registration implementation.

## Public beta account portal
Explicit owner activation: `git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-enable-accounts.sh`. The separate PHP service uses only limited MariaDB grants, password_hash Argon2id, native login for website authentication, CSRF, basic shared throttles, no email confirmation, no staff account access, and 10 characters per account. The temporary starting town is ID 8 and starting level 8 (sample profile). The gateway public mode is opt-in and keeps WebSocket origin checks and the existing 12 connection cap. Only the explicitly executed installation changes the fixed deployment controller. HTTPS remains the only public entry; neither database nor game TCP is published. Public beta has no password recovery yet. The portal lists characters and opens the native client, which requires entering credentials again; actual registration and game entry remain to be tested. Review privileged account and complete production abuse/backup protections before wider release.

## Account form 403 correction
The beta account portal originally used Referrer-Policy: no-referrer while requiring a strict Origin header on POST. A browser may send a null or absent Origin in that case, causing a blank HTTP 403 before registration. Use same-origin referrer policy, reject explicitly foreign origins and cross-site Fetch Metadata, retain mandatory session-bound CSRF validation, and show a readable error. Run `git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-update-accounts.sh`. The explicit updater tests a temporary container first, with intentionally invalid account data (no account inserted), then replaces only the account web service and repeats the form tests through public HTTPS. Existing database rows, login server and game are untouched. Browser sessions expire on account service replacement; reopen the form. A real registration and gameplay test is still required.
