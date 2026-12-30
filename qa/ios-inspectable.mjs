// Chỉ cho bản thử: bật soi WebView để Appium điều khiển được app trên simulator.
import { readFileSync, writeFileSync } from "node:fs";
const file = "ios/App/App/capacitor.config.json";
const config = JSON.parse(readFileSync(file, "utf8"));
config.ios = { ...config.ios, webContentsDebuggingEnabled: true };
writeFileSync(file, JSON.stringify(config));
