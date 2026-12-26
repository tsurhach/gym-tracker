// Phone app version of js/update.js: every file and drawing is inside the app, and new versions come from the
// App Store, so there is no cache to check and nothing to download.
import { INFO } from "../native/info.js";
export * from "./update.web.js";

export const reloadOnUpdate = () => {};
export const checkOnForeground = () => {};
export const runningVersion = async () => `${INFO.version} (${INFO.web})`;
export const savedPictureCount = async (urls) => urls.length;
export const downloadPictures = () => {};
