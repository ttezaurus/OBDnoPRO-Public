// classic-bridge.js — classic (SPP) Bluetooth transport for OBDnoPRO Android.
// Wraps @e-is/capacitor-bluetooth-serial and exposes a minimal, transport-shaped
// API that index.html's connectStream() consumes: scan / connectTo / write / onData / disconnect.
//
// NOT VERIFIED ON A REAL BUILD: @e-is/capacitor-bluetooth-serial's README confirms
// compatibility up to Capacitor 6.x; this project is pinned to Capacitor ^8.0.0.
// `npm install` + `npx cap sync android` is the real test — if the native Android
// project fails to resolve/compile this plugin, that is the first thing to check.
import { BluetoothSerial } from '@e-is/capacitor-bluetooth-serial';
import { Capacitor } from '@capacitor/core';

const native = Capacitor.isNativePlatform();
let connectedAddress = null;
let readListener = null;
let onDataCb = null;

async function ensureEnabled() {
  const en = await BluetoothSerial.isEnabled().catch(() => ({ enabled: false }));
  if (en.enabled) return;
  await BluetoothSerial.enable(); // triggers the Android enable/permission prompt
}

export const OBDClassicBluetooth = {
  isSupported: native,

  // Returns paired + freshly-discovered devices: [{id, name}]. The plugin's
  // own scan() already handles the Android 12+ BLUETOOTH_SCAN/CONNECT and
  // legacy ACCESS_FINE_LOCATION permission prompts internally.
  async scan() {
    await ensureEnabled();
    const r = await BluetoothSerial.scan();
    return (r.devices || []).map(d => ({ id: d.address || d.id, name: d.name || d.address || d.id }));
  },

  async connectTo(address) {
    if (connectedAddress && connectedAddress !== address) {
      try { await BluetoothSerial.disconnect({ address: connectedAddress }); } catch (e) {}
      connectedAddress = null;
    }
    // Most ELM327 classic clones accept the secure (paired) RFCOMM connection;
    // fall back to the insecure variant for the odd adapter that rejects bonding.
    try { await BluetoothSerial.connect({ address }); }
    catch (e) { await BluetoothSerial.connectInsecure({ address }); }
    connectedAddress = address;
    await BluetoothSerial.startNotifications({ address, delimiter: '' });
    if (readListener) { try { readListener.remove(); } catch (e) {} }
    readListener = BluetoothSerial.addListener('onRead', ev => {
      if (!onDataCb || typeof ev.value !== 'string' || !ev.value.length) return;
      onDataCb(new TextEncoder().encode(ev.value));
    });
  },

  onData(cb) { onDataCb = cb; },

  async write(bytes) {
    if (!connectedAddress) throw new Error('classic bluetooth: not connected');
    const text = bytes instanceof Uint8Array ? new TextDecoder().decode(bytes) : String(bytes);
    await BluetoothSerial.write({ address: connectedAddress, value: text });
  },

  async disconnect() {
    if (readListener) { try { readListener.remove(); } catch (e) {} readListener = null; }
    if (connectedAddress) {
      try { await BluetoothSerial.disconnect({ address: connectedAddress }); } catch (e) {}
      connectedAddress = null;
    }
  },

  get connectedId() { return connectedAddress; }
};

window.OBDClassicBluetooth = OBDClassicBluetooth;
