import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  Browser,
  detectBrowserPlatform,
  getInstalledBrowsers,
  install,
  resolveBuildId,
  uninstall,
} from "@puppeteer/browsers";

import { BINARY } from "./env.js";
import { PROJECT_ROOT_PATH } from "./path.js";

const cacheDir = path.join(PROJECT_ROOT_PATH, "node_modules", ".cache", "browsers");

// Branded Chrome ignores --load-extension, Chrome for Testing still honours it
async function installChromeForTesting() {
  const browser = Browser.CHROME;
  const buildId = await resolveBuildId(browser, detectBrowserPlatform(), "stable");
  const { executablePath } = await install({ browser, buildId, cacheDir });

  for (const installed of await getInstalledBrowsers({ cacheDir })) {
    if (installed.browser === browser && installed.buildId !== buildId) {
      await uninstall({ browser, buildId: installed.buildId, cacheDir });
    }
  }

  return executablePath;
}

export async function launchChrome({ extensionPath, headless }) {
  const executablePath = BINARY || (await installChromeForTesting());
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
