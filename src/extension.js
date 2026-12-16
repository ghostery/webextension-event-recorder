import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { PROJECT_ROOT_PATH } from "./path.js";

export function prepareExtension(controlUrl) {
  const extensionPath = fs.mkdtempSync(path.join(os.tmpdir(), "webextension-event-recorder-extension-"));
  fs.cpSync(path.join(PROJECT_ROOT_PATH, "extension"), extensionPath, { recursive: true });
  fs.writeFileSync(path.join(extensionPath, "config.json"), JSON.stringify({ controlUrl }));
  return extensionPath;
}
