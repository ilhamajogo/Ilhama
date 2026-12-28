# Ilhama browser playtest

This test branch preserves the Canary 3.6.1 server and MariaDB. The Render gateway is a separate free web service in Ohio.

- GET /healthz checks the gateway process.
- GET /readyz checks TCP connectivity to Canary (7172) and Login Server (8088).
- GET /access accepts a private testing key after GATEWAY_TOKEN is configured (at least 32 characters). Set it only in Render Environment, never commit it.
- GET / redirects authorized browsers to the client HTML, or reports that no bundle has been installed.
- POST /login forwards authenticated login requests and replaces the advertised public world endpoint with the gateway HTTPS host and port.
- WebSocket at / or /game forwards binary packets to Canary. Authentication, account validity and game state remain the responsibility of Canary.

## Client artifact

The GitHub Actions workflow builds pinned OpenTibiaBR OTClient Redemption source for 15.25 with Emscripten and the Ilhama endpoint. It disables the automatic download of proprietary client assets.

After validating the build and checking distribution rights, copy the contents of build-emscripten-web into client-dist (or set CLIENT_DIR to the installed directory). Keep the original HTML, JavaScript, WASM, data files and relative paths together. Do not commit account credentials, private keys, proprietary game assets or oversized compiled binaries to Git.

The gateway supplies COOP/COEP headers required by the threaded WebAssembly build and correct MIME types. The 1 GiB initial WASM memory is an upstream build constraint; Android support needs actual testing.

## Release gates

1. Successful configured client build and verified bundle.
2. Authorized 15.25 graphics and data available for the private test, with the correct client asset layout.
3. Publish the bundle to the gateway, set a strong testing key and review/disable any default game accounts before access is enabled.
4. Confirm the browser loads the WASM application and displays the login screen.
5. Use a dedicated test account to validate character selection, world entry, movement, combat, inventory, logout, persistence and reconnect.
6. Test two concurrent players and Android touch controls. Record errors and memory usage.
7. Review network access and production security before VPS migration.

Passing the gateway mock integration test or the TCP readiness check does not establish successful gameplay.
