# VorviK — web release automation

The owner explicitly installs two fixed root-owned local controllers once using:
```sh
git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-enable-web-updates.sh
```

Both poll the explicitly published `ilhama-vps-deploy` branch. The gateway can update exactly four files: server.cjs, browser-files.cjs, central-assets.js, native-world.js. The portal can update exactly vps-accounts.php. They use pinned existing Docker images, read-only mounts, non-root users, restricted resources and local health checks. The portal also runs syntax and non-writing form checks in a temporary candidate container and through HTTPS. Updates that fail restore the previous container where possible. Content fingerprints avoid unnecessary restarts and failed portal blobs are not repeatedly deployed. No fetched host script, Dockerfile, workflow, package installation or arbitrary root command runs automatically.

The account portal runtime, database, native game, login, asset packs, WebAssembly binary and map data are NOT updated by these timers. No database changes are made by the controllers. New application code still needs review and tests. Portal sessions expire when the PHP container changes. Gateway updates can disconnect players; use beta maintenance windows. Production map changes and binary upgrades need separately designed and authorized deployment procedures. The timers do not prove actual gameplay; test on a device.

Successful initial installation prints VORVIK WEB AUTO UPDATE ACTIVE. The private host state contains pinned image IDs, applied source revisions and logs. Do not share environment files or session tokens. The initial installer is not executed by the timer.
