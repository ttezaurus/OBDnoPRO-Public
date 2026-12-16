import { BleClient } from '@capacitor-community/bluetooth-le';
import { Capacitor } from '@capacitor/core';

const native = Capacitor.isNativePlatform();
window.__OBD_NATIVE_APP__ = native;
window.__OBD_PLATFORM__ = Capacitor.getPlatform(); // 'ios' | 'android' | 'web'

if (native) {
  let initialized = false;
  const normalize = (u) => String(u).toLowerCase();
  const diagLines = [];
  const diagPush = (...args) => {
    const line = new Date().toLocaleTimeString() + ' [OBD BLE] ' + args.map(v => typeof v === 'string' ? v : JSON.stringify(v)).join(' ');
    diagLines.push(line);
    if (diagLines.length > 500) diagLines.splice(0, diagLines.length - 500);
    try { window.dispatchEvent(new CustomEvent('obd-ble-diag', { detail: line })); } catch (e) {}
  };
  const trace = (...args) => { console.info('[OBD BLE]', ...args); diagPush(...args); };
  let savedMode = 'A';
  try { savedMode = localStorage.getItem('obdBleChannelMode') === 'B' ? 'B' : 'A'; } catch (e) {}
  window.__OBD_BLE_MODE__ = savedMode;
  window.__OBD_BLE_DIAG__ = {
    lines: diagLines,
    appLog: message => diagPush('[APP]', String(message)),
    setMode(mode) {
      const next = mode === 'B' ? 'B' : 'A';
      window.__OBD_BLE_MODE__ = next;
      try { localStorage.setItem('obdBleChannelMode', next); } catch (e) {}
      diagPush('channel mode selected: ' + next + (next === 'A' ? ' (FFF2/FFF1)' : ' (49535343…69FE / …18)'));
    }
  };

  function installDiagPanel() {
    if (!document.body || document.getElementById('obdBleDiagRoot')) return;
    const root = document.createElement('div');
    root.id = 'obdBleDiagRoot';
    root.style.cssText = 'position:fixed;right:10px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;font:13px system-ui,sans-serif;color:#f5f5f5';
    const toggle = document.createElement('button');
    toggle.textContent = 'BLE LOG';
    toggle.style.cssText = 'border:0;border-radius:20px;padding:10px 15px;background:#2459a6;color:#fff;font-weight:700;box-shadow:0 2px 12px #0005';
    const panel = document.createElement('div');
    panel.style.cssText = 'display:none;width:min(92vw,440px);max-height:62vh;margin-bottom:8px;padding:10px;background:#171b22;border:1px solid #596273;border-radius:12px;box-shadow:0 4px 20px #0008';
    const heading = document.createElement('div');
    heading.textContent = 'Android BLE diagnostics';
    heading.style.cssText = 'font-weight:700;margin-bottom:8px';
    const modeRow = document.createElement('div');
    modeRow.style.cssText = 'display:flex;gap:6px;margin-bottom:8px';
    const modeA = document.createElement('button');
    const modeB = document.createElement('button');
    for (const b of [modeA, modeB]) b.style.cssText = 'flex:1;padding:8px 5px;border:1px solid #738095;border-radius:8px;background:#303846;color:#fff';
    modeA.textContent = 'A · FFF2 / FFF1';
    modeB.textContent = 'B · 4953…';
    const hint = document.createElement('div');
    hint.textContent = 'Выбери канал ДО подключения. После смены канала переподключи адаптер.';
    hint.style.cssText = 'font-size:11px;color:#c5ccd7;margin-bottom:8px';
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:6px;margin-bottom:8px';
    const copy = document.createElement('button');
    const clear = document.createElement('button');
    for (const b of [copy, clear]) b.style.cssText = 'flex:1;padding:7px;border:1px solid #738095;border-radius:8px;background:#303846;color:#fff';
    copy.textContent = 'Скопировать лог';
    clear.textContent = 'Очистить';
    const out = document.createElement('pre');
    out.style.cssText = 'white-space:pre-wrap;overflow:auto;max-height:38vh;margin:0;padding:8px;background:#090c10;border-radius:8px;font:10px/1.35 ui-monospace,monospace;word-break:break-all;user-select:text';
    const refresh = () => {
      const mode = window.__OBD_BLE_MODE__ || 'A';
      modeA.style.background = mode === 'A' ? '#2459a6' : '#303846';
      modeB.style.background = mode === 'B' ? '#2459a6' : '#303846';
      out.textContent = diagLines.slice(-180).join('\n') || 'Лог пуст. Открой экран и подключи адаптер.';
      out.scrollTop = out.scrollHeight;
    };
    modeA.onclick = () => { window.__OBD_BLE_DIAG__.setMode('A'); refresh(); };
    modeB.onclick = () => { window.__OBD_BLE_DIAG__.setMode('B'); refresh(); };
    clear.onclick = () => { diagLines.length = 0; refresh(); };
    copy.onclick = async () => {
      const value = diagLines.join('\n');
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(value);
        else {
          const ta = document.createElement('textarea'); ta.value = value; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
        }
        copy.textContent = 'Скопировано';
        setTimeout(() => { copy.textContent = 'Скопировать лог'; }, 1400);
      } catch (e) { copy.textContent = 'Не удалось скопировать'; }
    };
    toggle.onclick = () => { panel.style.display = panel.style.display === 'none' ? 'block' : 'none'; refresh(); };
    modeRow.append(modeA, modeB); actions.append(copy, clear);
    panel.append(heading, modeRow, hint, actions, out); root.append(panel, toggle); document.body.appendChild(root);
    window.addEventListener('obd-ble-diag', refresh);
    refresh();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installDiagPanel, { once: true });
  else installDiagPanel();

  // Capacitor BLE write methods expect DataView. The Web Bluetooth-facing
  // OBDnoPRO core supplies Uint8Array from TextEncoder().
  function toDataView(data) {
    if (data instanceof DataView) return data;
    if (data instanceof ArrayBuffer) return new DataView(data);
    if (ArrayBuffer.isView(data)) {
      return new DataView(data.buffer, data.byteOffset, data.byteLength);
    }
    if (Array.isArray(data)) {
      const bytes = Uint8Array.from(data);
      return new DataView(bytes.buffer);
    }
    throw new TypeError('Unsupported BLE write payload: ' + Object.prototype.toString.call(data));
  }

  function asDataView(value) {
    if (value instanceof DataView) return value;
    if (value instanceof ArrayBuffer) return new DataView(value);
    if (ArrayBuffer.isView(value)) {
      return new DataView(value.buffer, value.byteOffset, value.byteLength);
    }
    // Capacitor plugin normally returns DataView; retain a safe fallback for
    // byte arrays returned by platform/plugin versions.
    if (Array.isArray(value)) {
      const bytes = Uint8Array.from(value);
      return new DataView(bytes.buffer);
    }
    throw new TypeError('Unsupported BLE notification payload: ' + Object.prototype.toString.call(value));
  }

  function hex(data) {
    const view = data instanceof DataView ? data : toDataView(data);
    return Array.from({ length: view.byteLength }, (_, i) =>
      view.getUint8(i).toString(16).padStart(2, '0')
    ).join(' ').toUpperCase();
  }

  class MiniEventTarget {
    constructor() { this._listeners = new Map(); }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) { this._listeners.get(type)?.delete(fn); }
    dispatchEvent(event) {
      event.target = this;
      for (const fn of this._listeners.get(event.type) || []) {
        try { fn.call(this, event); } catch (e) { console.error('[OBD BLE event]', e); }
      }
      return true;
    }
  }

  class NativeCharacteristic extends MiniEventTarget {
    constructor(device, serviceUuid, meta) {
      super();
      this.device = device;
      this.service = serviceUuid;
      this.uuid = normalize(meta.uuid);
      this.properties = { ...meta.properties };
      this._notifying = false;
    }
    async startNotifications() {
      if (this._notifying) return this;
      trace('notify:start', this.service, this.uuid);
      await BleClient.startNotifications(this.device.id, this.service, this.uuid, value => {
        try {
          const view = asDataView(value);
          trace('notify:rx', this.uuid, view.byteLength, hex(view));
          // Web Bluetooth consumers read notification bytes from event.target.value.
          // Keep the characteristic's value in sync before dispatching the event.
          this.value = view;
          this.dispatchEvent({ type: 'characteristicvaluechanged', value: view });
        } catch (e) {
          console.error('[OBD BLE] notify payload error', this.uuid, e);
        }
      });
      this._notifying = true;
      trace('notify:ready', this.service, this.uuid);
      return this;
    }
    async stopNotifications() {
      if (!this._notifying) return this;
      await BleClient.stopNotifications(this.device.id, this.service, this.uuid);
      this._notifying = false;
      trace('notify:stopped', this.service, this.uuid);
      return this;
    }
    async writeValueWithoutResponse(data) {
      const view = toDataView(data);
      trace('tx:writeWithoutResponse', this.uuid, view.byteLength, hex(view));
      try {
        const result = await BleClient.writeWithoutResponse(this.device.id, this.service, this.uuid, view);
        trace('tx:writeWithoutResponse:ok', this.uuid);
        return result;
      } catch (e) { trace('tx:writeWithoutResponse:error', this.uuid, String(e)); throw e; }
    }
    async writeValue(data) {
      const view = toDataView(data);
      trace('tx:write', this.uuid, view.byteLength, hex(view));
      try {
        const result = await BleClient.write(this.device.id, this.service, this.uuid, view);
        trace('tx:write:ok', this.uuid);
        return result;
      } catch (e) { trace('tx:write:error', this.uuid, String(e)); throw e; }
    }
    async writeValueWithResponse(data) { return this.writeValue(data); }
    async readValue() { return BleClient.read(this.device.id, this.service, this.uuid); }
  }

  class NativeService {
    constructor(device, meta) {
      this.device = device;
      this.uuid = normalize(meta.uuid);
      this._chars = (meta.characteristics || []).map(c => new NativeCharacteristic(device, this.uuid, c));
    }
    async getCharacteristics() { return this._chars; }
  }

  class NativeGatt {
    constructor(device) { this.device = device; this.connected = false; }
    async connect() {
      await ensureInit();
      trace('gatt:connect:start', this.device.id);
      await BleClient.connect(this.device.id, () => {
        this.connected = false;
        trace('gatt:disconnected', this.device.id);
        this.device.dispatchEvent({ type: 'gattserverdisconnected' });
      });
      this.connected = true;
      trace('gatt:connected', this.device.id);
      return this;
    }
    disconnect() {
      if (!this.connected) return;
      this.connected = false;
      BleClient.disconnect(this.device.id).catch(e => console.warn('[OBD BLE disconnect]', e));
    }
    async getPrimaryServices() {
      const services = await BleClient.getServices(this.device.id);
      trace('gatt:services', services.length);
      return services.map(s => new NativeService(this.device, s));
    }
  }

  class NativeDevice extends MiniEventTarget {
    constructor(info) {
      super();
      this.id = info.deviceId;
      this.name = info.name || 'BLE device';
      this.gatt = new NativeGatt(this);
    }
  }

  async function ensureInit() {
    if (initialized) return;
    trace('initialize:start');
    await BleClient.initialize({ androidNeverForLocation: true });
    initialized = true;
    trace('initialize:ready');
  }

  const api = {
    async requestDevice(options = {}) {
      await ensureInit();
      const filter = options.filters?.[0] || {};
      const request = { optionalServices: (options.optionalServices || []).map(normalize) };
      if (filter.name || options.name) request.name = filter.name || options.name;
      else if (filter.namePrefix || options.namePrefix) request.namePrefix = filter.namePrefix || options.namePrefix;
      const info = await BleClient.requestDevice(request);
      return new NativeDevice(info);
    },
    async getDevices() {
      await ensureInit();
      const saved = (() => { try { return JSON.parse(localStorage.getItem('adapter') || 'null'); } catch { return null; } })();
      if (!saved?.id) return [];
      const devices = await BleClient.getDevices([saved.id]);
      return devices.map(d => new NativeDevice(d));
    }
  };

  window.OBDNativeBluetooth = api;
  console.info('[OBDnoPRO] Native Android BLE bridge ready');
}
