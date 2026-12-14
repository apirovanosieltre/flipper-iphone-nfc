# NFC Lab — Flipper + iPhone

## Step 1: BLE proof of concept

Standalone static diagnostic page, without dependencies, build steps or backend. It connects to a user-selected BLE device, checks the Flipper serial GATT service and standard Battery and Device Information services, and lists characteristic metadata. The only characteristic value read is the battery level. It does not send RPC commands, write characteristics or access NFC cards.

### Deploy (Cloudflare Pages)

1. In Workers & Pages, create a Pages project using Git integration.
2. Select this repository and the main branch.
3. Framework preset: None. Build command: leave empty. Build output directory: `.`.
4. Deploy and open the resulting HTTPS URL inside Bluefy on iPhone.

### Hardware test

1. Enable Bluetooth on iPhone and Flipper (Settings > Bluetooth).
2. Disconnect the official Flipper app and other BLE clients.
3. Open the deployed URL in Bluefy and grant Bluetooth permission.
4. Tap Cerca e connetti and choose your Flipper. Confirm the pairing code if prompted.
5. Check the GATT connection, battery (if exposed) and serial service.
6. If a service is unavailable, export the diagnostic log or copy its text. A missing service is not proof of hardware incompatibility: browser permissions, pairing and firmware may affect discovery.

Acceptance criteria: the Flipper is visible, GATT connects and the serial service is discovered. Battery level is optional. Actual iOS hardware compatibility has not yet been verified.

Chrome/Edge on supported desktop or Android devices can also be used. Safari on iOS does not provide Web Bluetooth. Bluefy is a browser, not a way to enable BLE in Safari-installed PWAs.

Next: validate the read-only device information RPC, then move the verified transport into an Angular application. Intended for personally owned devices and authorized NFC testing. Diagnostic data stays local; do not publish personal identifiers in logs.

References:
- https://bluefy.app/guide.html
- https://developer.mozilla.org/en-US/docs/Web/API/Bluetooth/requestDevice
- https://docs.flipper.net/zero/mobile-app
- https://github.com/EstebanFuentealba/flipper-zero-bluetooth-serial-poc

## Step 2 (v0.2): read-only RPC diagnostics

After the confirmed iPhone/Bluefy GATT test, the page now exposes three manually triggered RPC requests: ping (echo), protocol version and device information. It subscribes to the Flipper-to-client characteristic, reads the big-endian flow-control buffer capacity, and sends only short length-delimited protobuf requests (at most 20 bytes) through the client-to-Flipper characteristic. It correlates responses by command ID, handles fragmented frames and multipart device info, and disconnects on RPC errors to reset the stream. No NFC or persistent write operation is provided.

Test in order: connect, Test ping, Versione RPC, Info dispositivo. On an error, reconnect and use Copia log (manual selection fallback), without needing downloads. Device information and raw diagnostic frames may contain identifiers; redact before sharing publicly. The ping time includes BLE setup on the first request. Codec vectors and fragmented/combined response parsing checked in isolation; physical RPC and Cloudflare deployment remain to be verified.

Protocol references: https://github.com/flipperdevices/flipperzero-protobuf/blob/dev/flipper.proto and https://github.com/flipperdevices/flipperzero-protobuf/blob/dev/system.proto ; BLE transport: https://github.com/flipperdevices/flipperzero-firmware/blob/dev/targets/f7/ble_glue/services/serial_service_uuid.inc and https://github.com/flipperdevices/flipperzero-firmware/blob/dev/applications/services/bt/bt_service/bt.c .

## v0.3 — Connection lifecycle

GATT state and confirmed RPC liveness are displayed separately. The foreground monitor checks the GATT flag every 2 seconds and sends a read-only RPC echo after 15 seconds without a confirmed response. Returning to the page triggers a check; hidden pages do not start heartbeat requests. An RPC failure disconnects and clears stale session state. The reconnect button reuses the last verified device in memory or retrieves it by its locally saved ID using getDevices() when the browser supports it. Otherwise use the device chooser. No automatic background reconnect. Navigation away attempts best-effort disconnect. Bluefy may suspend timers and may not implement getDevices; physical testing is required. Manual tests: power off Flipper while connected, return after backgrounding, reload and reconnect, and confirm intentional disconnect remains disconnected.

## v0.4 — Automatic reconnect and background recovery

Supersedes v0.3's foreground-only reconnect policy. After a successful RPC reply, persist only the authorized device ID and connection intent locally. Automatic reconnect is enabled by default, using delays of 1/2/4/8/16/30 seconds (rounded by the 2-second monitor tick); the backoff resets after verified RPC. No automatic device picker: getDevices() is used only if available, otherwise user selection is required after reload. Manual disconnect clears intent and invalidates pending attempts. A GATT connection attempt has a 12-second application timeout; if the underlying browser request remains pending, further attempts wait for its settlement to avoid overlapping connections. Reload if Bluefy never settles it.

Background attempts are enabled by default but can be disabled. Keep the existing connection on visibility changes and bfcache suspension; attempt GATT reconnect when JavaScript is allowed to run, postpone service discovery and RPC ping until foreground. Full page navigation releases the old session best effort. Focus, pageshow, visibilitychange, and the optional Bluefy app-state bridge trigger recovery. The undocumented boolean polarity of the bridge is not assumed. Reacquire services and notifications after reconnect. The optional keep-awake control uses Bluefy's setScreenDimEnabled(false) if exposed, otherwise Screen Wake Lock API. No background execution guarantee when iOS suspends or terminates the browser; this is not native state restoration.

Mock checks passed for script initialization, verified ping, disconnect scheduling, reconnect with renewed notification subscription, and cancellation of retry intent. Real hardware tests: leave Bluefy for 30–60 seconds; lock screen; power-cycle Flipper; reload after successful ping; explicitly disconnect and ensure it stays disconnected. In Bluefy settings check the allowed BLE peripheral manager and permit the owned Flipper for background connection if exposed. Cloudflare deployment and device behavior not verified here.

## v0.6 — NFC Workspace

The initial NFC interface has three tabs: NFC, Archivio, Dispositivo. The device tab retains v0.5 connection, reconnection, background handling and RPC diagnostics. The header displays GATT/RPC availability in every tab.

### First real NFC test

1. On the Flipper, open NFC → Read, scan a personally owned test tag and save the result.
2. Open the v0.6 website in Bluefy and connect the Flipper; wait for RPC verification.
3. Return to NFC and select File dal Flipper. The app reads the contents of /ext/nfc using the official storage ListRequest (7) / ListResponse (8).
4. Open a directory if needed, then select Leggi on a .nfc file. The app reads that file using storage ReadRequest (9) / ReadResponse (10), reassembles chunks and checks the advertised file size.
5. Inspect metadata, Classic sector coverage and data blocks, or Ultralight/NTAG page coverage. Unknown bytes are not assumed to be zero. Classic sector trailers and manufacturer block raw bytes are excluded from display; comparison excludes them. Other device formats have metadata only.
6. Alternatively select Importa file .nfc to open a local backup without Bluetooth. Explicitly save a backup to the browser archive if desired; search, reopen, delete and compare two Classic backups of the same type. The original backup is stored locally only after confirmation and may contain sensitive data. It is not encrypted by the app. No cloud synchronization.

The firmware RPC interface supports saved-file transfer; this release does not provide direct NFC RF scan from the phone, card emulation, writes, or key recovery. No FAP or firmware modifications are required for the proposed saved-file workflow. Compatibility of the new storage requests with the installed firmware and Bluefy is still unverified on hardware.

Transport now splits requests into at most 20-byte BLE writes, checks available buffer capacity before sending and parses repeated ListResponse entries. File transfers are bounded at 128 KiB and RPC response parts at 256, with a 10-second reply deadline. Raw storage payloads are omitted from diagnostic hex logging. Local archive capped at 30 items subject to browser storage quota.

Checks passed in isolated JS simulation: initialization, Classic 1K/4K sector geometry, exclusion of trailers, unknown-byte coverage, NTAG pages, backup comparison, directory confinement, repeated protobuf entries, fragmented frame reconstruction and invalid input rejection. Physical transfer and deployment remain to be verified.

Protocol: https://github.com/flipperdevices/flipperzero-protobuf/blob/dev/storage.proto ; firmware storage handler: https://github.com/flipperdevices/flipperzero-firmware/blob/dev/applications/services/rpc/rpc_storage.c .

## v0.7 — Guided NFC acquisition from iPhone

From NFC, select Avvia lettura guidata. The app starts the official GUI screen stream (RPC 20), renders incoming 128×64 framebuffer messages (22) and tries to start the built-in NFC app by name using the ordinary application start command (16), not its emulation-oriented RPC mode. If NFC cannot launch automatically, use the displayed menu manually. The remote pad sends explicit short input sequences (23: press, short, release). Select Read, present your own test tag physically to the Flipper, then use Save and confirm the filename on the remote screen. Select Ho salvato · apri file to stop the screen stream (21) and browse the saved NFC files. No automatic button macros, direct RF scanning API, automatic tag writes, emulation, or additional firmware are introduced.

Screen frames are excluded from normal raw BLE diagnostic logs while streaming; only horizontal and horizontal-flipped display input is supported. A frame may remain unchanged while the device is idle. No screen streaming or remote input is automatically resumed after disconnection. Leaving the NFC tab or backgrounding requests a best-effort stream stop; BLE reconnection is preserved. The browser may suspend before stream stop completes, so the next foreground recovery finishes it if necessary.

Mock checks passed: JS initialization, pixel layout and horizontal flip, fragmented framebuffer, NFC app launch, remote input command sequence, background stream stop and reset. Actual Bluefy display stream, firmware app launch, tag reading and Cloudflare deploy still need physical testing. Based on https://github.com/flipperdevices/flipperzero-protobuf/blob/dev/gui.proto and https://github.com/flipperdevices/flipperzero-firmware/blob/dev/applications/services/rpc/rpc_gui.c .

## v0.8-dev — Dashboard, NFC Smart Import and resilience

Development is isolated on branch dev. The main branch remains v0.7 for hardware testing.

- Dashboard: bottom navigation, live connection metrics, archive counters, recent session acquisitions, and an explicitly synthetic demo that does not save/export data.
- NFC: snapshot the root /ext/nfc before guided acquisition; after the user confirms Save, automatically open a single newly named root NFC file. Multiple files, overwrites, nested folders, missing snapshot or changed session require manual selection. No automatic RF scan or blind inputs.
- BLE: central serialized RPC queue, session-epoch checks, storage response progress, inactivity deadline 15 s with a 120 s total deadline for list/read. Verify received file size against listing; this is not yet a cryptographic checksum. Keep stale display timestamp visible and warn after 15 s.
- Analysis: search Classic data blocks by hex/ASCII (no manufacturer block or sector trailers), comparison chart, normalized exact-backup duplicates, basic Type 2 NDEF Text/URI decoding for complete records, report without UID/raw data, explicit original backup export. URI values are not automatically opened.
- Local archive: IndexedDB preferred; first use copies legacy LocalStorage archive without deleting it. LocalStorage fallback only if IndexedDB cannot be opened; if reading/writing an opened database fails, prevent silent overwrite. Limit remains 30 backups. The archive is not encrypted. Separate preview origins have separate browser storage.
- Offline: experimental explicit opt-in Service Worker, network-first application shell only, no personal data cached. Enable only on a separate dev preview origin. Requires browser support and HTTPS. No guarantee of BLE/background behavior offline.
- Automated Node regression: node tests/regression.mjs. GitHub Actions workflow runs on pushes and pull requests. Mock checks include parser geometry, duplicate detection, smart import, NDEF, search, comparison, path constraints, fragmented protobuf and LocalStorage fallback. Real IndexedDB migration, service-worker lifecycle, BLE progress, RPC serialization under contention and Cloudflare preview still need verification.

### Remaining work in points 1–3

Archive encryption with backup/recovery UX and migration tests; stronger file integrity (checksum verified against device); access-condition summary for owned test tags without exposing keys; additional NDEF formats and record encodings; automatic detection of overwritten or nested backups with safe selection; persisted acquisition history, expanded integration tests and mobile accessibility/visual QA. Keep current hardware test workflow independent.

### Future expansion (point 4 — reserved, not implemented)

Flipper Remote independent of NFC, microSD File Manager, Device Monitor, Backup Manager, read-only catalog of personal Sub-GHz/IR files and personal IR remote organization. Evaluate each after NFC and BLE stability. Possible umbrella name: Flipper Studio. Do not mix these modules into the current development tranche.


## Classic Lab — feature preview

Open **NFC → Classic Lab**. The module is inline, so the existing opt-in offline shell contains it without caching user files. The original acquisition UI and BLE transport remain unchanged.

- Offline: read Classic Mini/1K/4K Flipper .nfc, MCT sector text, and raw .mfd/.bin (exact sizes only). Text .dump is accepted only if it has a recognized header. Partial MCT dumps require explicit variant selection when ambiguous; an apparently complete prefix may still be a partial larger card, so select its actual type. Unknown bytes remain unknown.
- Work on a copy: only complete data blocks are editable; manufacturer and sector trailer blocks are protected. Compare complete data blocks with another backup; show HEX/ASCII, access-bit redundancy and C1/C2/C3 groups, and validated signed Value Block values. The access-bit display is not a full permission table.
- Export MCT text or complete binary; .nfc export requires the original Flipper metadata. No invented UID, RF metadata or padding. Exports may contain sensitive bytes and require confirmation. Real MCT/Bluefy interoperability must still be tested.
- Dictionary editor: import multiple user-provided .keys/.dict/.dic/.txt, one 12-digit HEX entry per line; normalize, deduplicate, edit, export plaintext with confirmation. Session only; no automated key discovery, cloud, or encrypted persistent vault. Existing NFC archive is unchanged and remains unencrypted.
- RPC: the new workspace links to existing guided screen control and saved-file import, plus an application lock/storage listing probe (PB_App lock status 17/18, PB_Storage list 7/8). A successful response proves only these calls work, not NFC RF capability. No file upload, direct RF block commands, tag writes or custom FAP are implemented in this branch.
- Official sources reviewed: https://github.com/flipperdevices/flipperzero-nfc-rpc (host utilities pinned to specific submodules, not a general NFC command API), https://github.com/flipperdevices/flipperzero-protobuf/blob/dev/application.proto and https://github.com/flipperdevices/flipperzero-firmware/blob/dev/applications/main/nfc/nfc_app.c (stock NFC RPC callback supports session close, app exit and load file, rejects unhandled events), https://github.com/ikarus23/MifareClassicTool.
- Before a firmware adapter: confirm exact installed firmware and RPC version; test lock/status, reconnect, read-only guided NFC with a blank lab tag and import; compare known fixture data and byte counts; define a versioned capability handshake and an explicit cancel/timeout path. Do not treat app-start or a generic data-exchange envelope as proof of direct NFC support. Any later write feature needs a separately reviewed hardware implementation and controlled blank-tag verification.
- Regression checks: `node tests/regression.mjs` includes synthetic fixtures for Classic geometry, formats, unknown bytes, protected blocks, comparisons, access redundancy, Value Block and dictionaries. Hardware/Bluefy testing is not covered.



## Diagnostic FAP bridge (protocol v1, experimental)

Source: `firmware/flipper_lab_bridge/`. This is a separate application, not a firmware patch. It has no NFC/RF commands and does not access files, keys or tag data.

The stock firmware exports the App RPC callback and data exchange API. A host StartRequest with argument exactly `RPC` asks the loader to supply its own RPC context. The app registers its callback and sends an APP_STARTED notification (field 58). DataExchange (field 65) is an unsolicited application data envelope in both directions; its result is separate from the command acknowledgement. The host checks both, on the same connection/epoch, before requesting a clean AppExit (47). On failure after a launch attempt it closes the RPC connection instead of blindly sending AppExit to an unknown app.

The fixed v1 diagnostic request is eight bytes: magic FL, version, HELLO opcode, and four random correlation bytes. The ten-byte response echoes those bytes with reply opcode, diagnostics flag 1, RF capability 0. The nonce correlates a reply, not cryptographic authentication. All other app commands are rejected except the exit/session-close lifecycle. No raw generic commands are exposed in the PWA.

### Build and install

1. Confirm the firmware version on the Flipper and choose its matching SDK. The CI job builds against the latest official release SDK; this may not match your device.
2. On a PC with Python: `python -m pip install ufbt`, then `cd firmware/flipper_lab_bridge`, `ufbt update --channel=release`, and `ufbt` (use a matching SDK if not on current official release).
3. Copy the produced `dist/flipper_lab_bridge.fap` via qFlipper or microSD to `/ext/apps/Tools/flipper_lab_bridge.fap` (path on SD: apps/Tools). Launch from the PWA, not manually. Manual launch without an RPC context exits.
4. Connect Bluefy, close other Flipper apps, then NFC → Classic Lab → Collegamento NFC RPC → Test adattatore FAP. Expected: diagnostics only, protocol 1, confirmed close. If it times out, disconnect/reconnect, check firmware, SDK and exact path. Do not retry repeatedly or enable RF.
5. Check that the normal file import and reconnection still work. No NFC card is needed.

CI: `.github/workflows/bridge-fap.yml` builds via official uFBT and uploads a binary artifact if successful. The JavaScript regression suite covers request/reply validation; native build, app lifecycle, firmware compatibility and BLE roundtrip still require validation. Source reference: https://developer.flipper.net/flipperzero/doxygen/rpc__app_8h.html, https://github.com/flipperdevices/flipperzero-protobuf/blob/dev/flipper.proto, https://github.com/flipperdevices/flipperzero-ufbt.

