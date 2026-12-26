// The phone side, by name. GymPhone is our own Swift file (ios/App/App/GymPhone.swift); the others are Capacitor's.
const plugin = (name) => globalThis.Capacitor.registerPlugin(name);
export const phone = plugin("GymPhone");
export const notices = plugin("LocalNotifications");
export const files = plugin("Filesystem");
export const share = plugin("Share");
