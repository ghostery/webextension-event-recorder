import path from "node:path";
import {
  detectBrowserPlatform,
  getInstalledBrowsers,
  install,
  resolveBuildId,
  uninstall,
} from "@puppeteer/browsers";

import { PROJECT_ROOT_PATH } from "./path.js";

const cacheDir = path.join(PROJECT_ROOT_PATH, "node_modules", ".cache", "browsers");

export async function installLatestStable(browser) {
  const buildId = await resolveBuildId(browser, detectBrowserPlatform(), "stable");
  const { executablePath } = await install({ browser, buildId, cacheDir });

  for (const installed of await getInstalledBrowsers({ cacheDir })) {
    if (installed.browser === browser && installed.buildId !== buildId) {
      await uninstall({ browser, buildId: installed.buildId, cacheDir });
    }
  }

  return executablePath;
}
