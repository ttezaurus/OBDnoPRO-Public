import fs from 'node:fs';
const file = 'ios/App/Podfile';
let content = fs.readFileSync(file, 'utf8');

// SwiftSocket (a transitive dependency of capacitor-tcp-socket on iOS) still
// declares SWIFT_VERSION = 3.0 in its podspec. Current Xcode refuses to build
// Swift 3 at all ("SWIFT_VERSION '3' is unsupported"). Force every pod target
// to a modern Swift version — this only touches the Pods project, not the App
// target itself, and is safe even for pods that already specify 5.0/6.0.
const fix = [
  "    # patch-podfile.mjs: normalize SWIFT_VERSION — SwiftSocket (capacitor-tcp-socket)",
  "    # ships with an unsupported Swift 3 setting that current Xcode rejects.",
  "    installer.pods_project.targets.each do |target|",
  "      target.build_configurations.each do |config|",
  "        config.build_settings['SWIFT_VERSION'] = '5.0'",
  "      end",
  "    end"
].join('\n');

if (content.includes("patch-podfile.mjs")) {
  console.log('Podfile already patched, skipping.');
} else if (/post_install do \|installer\|/.test(content)) {
  // Capacitor's generated Podfile already has its own post_install hook
  // (normally setting the deployment target) — insert into it rather than
  // adding a second one, since CocoaPods only runs the last-defined hook.
  content = content.replace(/post_install do \|installer\|/, m => m + '\n' + fix);
  fs.writeFileSync(file, content);
  console.log('Podfile: inserted SWIFT_VERSION fix into existing post_install hook.');
} else {
  content += `\n\npost_install do |installer|\n${fix}\nend\n`;
  fs.writeFileSync(file, content);
  console.log('Podfile: appended new post_install hook with SWIFT_VERSION fix.');
}
