import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Browser } from "@puppeteer/browsers";

import { installLatestStable } from "./browsers.js";
import { BINARY } from "./env.js";

export async function launchChrome({ extensionPath, headless }) {
  // Branded Chrome ignores --load-extension, Chrome for Testing still honours it
  const executablePath = BINARY || (await installLatestStable(Browser.CHROME));
  const profilePath = fs.mkdtempSync(path.join(os.tmpdir(), "webextension-event-recorder-chrome-"));

  fs.mkdirSync(path.join(profilePath, "Default"));
  fs.writeFileSync(
    path.join(profilePath, "Default", "Preferences"),
    JSON.stringify({
      // enable "Extended preloading" for speculationrules
      net: { network_prediction_options: 3 },
    }),
  );

  const child = spawn(
    executablePath,
    [
      `--user-data-dir=${profilePath}`,
      `--load-extension=${extensionPath}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-search-engine-choice-screen",
      ...(headless ? ["--headless=new"] : []),
      ...(process.env.CI ? ["--no-sandbox", "--disable-dev-shm-usage"] : []),
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const exited = new Promise((resolve) => child.once("exit", resolve));

  return {
    exited,
    async close() {
      child.kill();
      await exited;
      fs.rmSync(profilePath, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
