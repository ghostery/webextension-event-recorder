import path from "node:path";
import fs from "node:fs";
import zlib from "node:zlib";

import { PROJECT_ROOT_PATH } from "./path.js";
import { BROWSER }from "./env.js";

export function saveEvents(scenario, events, { compress = false } = {}) {
  const outputFolderPath = path.join(PROJECT_ROOT_PATH, "output");
  let outputFilePath = path.join(outputFolderPath, `events_${scenario}_${BROWSER}.log`);
  let output = events.map(event => JSON.stringify(event)).join("\n");

  fs.mkdirSync(outputFolderPath, { recursive: true });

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
}
