import { saveBrowser, saveEvents } from "./output.js";
import { startSession } from "./session.js";
import { COMPRESS, SCENARIO } from "./env.js";

if (!SCENARIO) {
  throw new Error('--scenario <NAME> has to be specified when --record is in use');
}

const session = await startSession({ headless: false });

try {
  const recordingStart = Date.now();

  const browserExited = await Promise.race([
    session.control.idle.then(() => false),
    session.browser.exited.then(() => true),
  ]);

  if (!browserExited) {
    // let the events of the closing tabs and windows arrive
    await new Promise(r => setTimeout(r, 1000));
    await session.control.flushEvents();
  }

  const events = session.control.eventsBetween(recordingStart, Date.now());

  const recording = saveEvents(SCENARIO, events, {
    compress: COMPRESS,
  });
  saveBrowser(session.browserInfo, [recording]);
} finally {
  await session.close();
}
