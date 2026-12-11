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
