import path from "node:path";
import fs from "node:fs";
import zlib from "node:zlib";

import { PROJECT_ROOT_PATH } from "./path.js";
import { BROWSER }from "./env.js";

export const OUTPUT_PATH = path.join(PROJECT_ROOT_PATH, "output");
export const BROWSER_FILE_NAME = `browser_${BROWSER}.json`;

export function saveEvents(scenario, events, { compress = false } = {}) {
  let outputFilePath = path.join(OUTPUT_PATH, `events_${scenario}_${BROWSER}.log`);
  let output = events.map(event => JSON.stringify(event)).join("\n");

  fs.mkdirSync(OUTPUT_PATH, { recursive: true });

  if (fs.existsSync(outputFilePath)) {
    fs.unlinkSync(outputFilePath);
  }

  if (compress) {
    outputFilePath += ".br";
    output = zlib.brotliCompressSync(output, {
      params: {
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
      },
    });
  }

  fs.writeFileSync(outputFilePath, output);

  return path.basename(outputFilePath);
}

// describes the last run only, the recordings of earlier runs may come from another version
export function saveBrowser(browserInfo, recordings) {
  fs.mkdirSync(OUTPUT_PATH, { recursive: true });
  fs.writeFileSync(
    path.join(OUTPUT_PATH, BROWSER_FILE_NAME),
    `${JSON.stringify({ browser: BROWSER, ...browserInfo, recordings }, null, 2)}\n`,
  );
}
