import fs from "node:fs";

import { launchChrome } from "./chrome.js";
import { startControlServer } from "./control.js";
import { BROWSER } from "./env.js";
import { prepareExtension } from "./extension.js";
import { launchFirefox } from "./firefox.js";
import { createSteering } from "./steering.js";

export async function startSession({ headless }) {
  const control = await startControlServer();
  const extensionPath = prepareExtension(control.url);
  let browser;
  let browserInfo;

  async function close() {
    await browser?.close();
    await control.close();
    fs.rmSync(extensionPath, { recursive: true, force: true });
  }

  try {
    const launch = BROWSER === "firefox" ? launchFirefox : launchChrome;
    browser = await launch({ extensionPath, headless });
    await control.waitForExtension();
    browserInfo = await control.send("getBrowserInfo");
  } catch (e) {
    await close();
    throw e;
  }

  return { control, browser, browserInfo, steering: createSteering(control), close };
}
