// classic-bridge.js — iOS stub.
// Classic (SPP) Bluetooth is blocked by iOS for non-MFi accessories, so there is
// nothing to wrap here. The real plugin (@e-is/capacitor-bluetooth-serial) is
// NOT installed in the iOS project: its Swift code still uses the removed
// CAPPluginCall.success() API and fails to compile against Capacitor 8.
// index.html checks `bridge.isSupported` and shows "no BT" for this transport.
const unsupported = () => Promise.reject(new Error('classic bluetooth is not supported on iOS'));

export const OBDClassicBluetooth = {
  isSupported: false,
  scan: unsupported,
  connectTo: unsupported,
  onData() {},
  write: unsupported,
  async disconnect() {},
  get connectedId() { return null; }
};

window.OBDClassicBluetooth = OBDClassicBluetooth;
