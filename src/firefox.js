import fs from "node:fs";
import path from "node:path";
import webExt from "web-ext";

import { BINARY } from "./env.js";

const EXTENSION_UUID = "hoiglcaaplgojoakdeoicoabmoboonik";

export async function launchFirefox({ extensionPath, headless }) {
  const manifest = JSON.parse(fs.readFileSync(path.join(extensionPath, "manifest.json")));
  const runner = await webExt.cmd.run({
    sourceDir: extensionPath,
    target: ["firefox-desktop"],
    firefox: BINARY || undefined,
    startUrl: "about:blank",
    args: headless ? ["-headless"] : [],
    pref: {
      // without it every run gets a random moz-extension:// origin, which ends up in the recordings;
      // web-ext writes the value into user.js verbatim, hence the escaped quotes
      "extensions.webextensions.uuids": JSON.stringify({
        [manifest.browser_specific_settings.gecko.id]: EXTENSION_UUID,
      }).replaceAll('"', '\\"'),
    },
    noInput: true,
    noReload: true,
  });
  const exited = new Promise((resolve) => runner.registerCleanup(resolve));

  return {
    exited,
    async close() {
      await runner.exit();
      await exited;
    },
  };
}
