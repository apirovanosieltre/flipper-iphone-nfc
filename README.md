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
