// wifi-bridge.js — raw TCP transport for WiFi ELM327 adapters.
// Most clone WiFi adapters expose a plain TCP socket server (commonly on
// 192.168.0.10:35000, but this varies a lot by brand/firmware — the app asks
// the user for IP:port rather than guessing one value for every adapter).
//
// Wraps capacitor-tcp-socket (Android: java.net.Socket, iOS: SwiftSocket).
import { TcpSocket, DataEncoding } from 'capacitor-tcp-socket';
import { Capacitor } from '@capacitor/core';

const native = Capacitor.isNativePlatform();
let clientId = null;
let onDataCb = null;
let pollTimer = null;

// capacitor-tcp-socket is poll-based (read()), not event-based like the BLE/
// classic bridges. We poll on a short interval and forward whatever bytes
// came in — ELM327 responses are short ASCII lines, this is plenty fast
// relative to the protocol's own ~50-300ms turnaround.
function startPolling() {
  stopPolling();
  pollTimer = setInterval(async () => {
    if (!clientId) return;
    try {
      const r = await TcpSocket.read({ client: clientId, encoding: DataEncoding.UTF8, timeout: 50 });
      if (r && r.result && r.result.length && onDataCb) onDataCb(new TextEncoder().encode(r.result));
    } catch (e) { /* read timeout with nothing available — expected, not an error */ }
  }, 60);
}
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

export const OBDWifi = {
  isSupported: native,

  async connectTo(ip, port) {
    if (clientId) { try { await TcpSocket.disconnect({ client: clientId }); } catch (e) {} clientId = null; stopPolling(); }
    const r = await TcpSocket.connect({ ipAddress: ip, port: Number(port) });
    clientId = r.client;
    startPolling();
  },

  onData(cb) { onDataCb = cb; },

  async write(bytes) {
    if (!clientId) throw new Error('wifi: not connected');
    const text = bytes instanceof Uint8Array ? new TextDecoder().decode(bytes) : String(bytes);
    await TcpSocket.send({ client: clientId, data: text, encoding: DataEncoding.UTF8 });
  },

  async disconnect() {
    stopPolling();
    if (clientId) { try { await TcpSocket.disconnect({ client: clientId }); } catch (e) {} clientId = null; }
  },

  get connectedId() { return clientId; }
};

window.OBDWifi = OBDWifi;
