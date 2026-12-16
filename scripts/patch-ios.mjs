import fs from 'node:fs';
const file = 'ios/App/App/Info.plist';
let xml = fs.readFileSync(file, 'utf8');

// NSBluetoothAlwaysUsageDescription — required for CoreBluetooth (BLE) access.
// NSLocalNetworkUsageDescription — required since iOS 14 to open sockets to
// devices on the local network (the WiFi ELM327 adapters connect this way).
// Classic Bluetooth (SPP) has no iOS entitlement to add here: iOS blocks it
// for any accessory that isn't Apple MFi-certified, at the OS level — adding
// NSBluetoothAlwaysUsageDescription does not unlock it, so no classic-BT key
// is added for iOS, unlike Android's manifest permissions.
const entries = {
  NSBluetoothAlwaysUsageDescription: 'Приложению нужен Bluetooth для подключения к OBD-II адаптеру (ELM327 BLE).',
  NSLocalNetworkUsageDescription: 'Приложению нужен доступ к локальной сети для подключения к WiFi OBD-II адаптеру.'
};

for (const [key, value] of Object.entries(entries)) {
  if (xml.includes(`<key>${key}</key>`)) continue; // already present — leave as is
  const block = `\t<key>${key}</key>\n\t<string>${value}</string>\n`;
  xml = xml.replace('<dict>', '<dict>\n' + block);
}

fs.writeFileSync(file, xml);
console.log('iOS Info.plist patched: Bluetooth + Local Network usage descriptions added.');
console.log('NOTE: classic (SPP) Bluetooth has no iOS entitlement — blocked by iOS itself for non-MFi accessories.');
