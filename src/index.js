import { saveBrowser, saveEvents } from "./output.js";
import { getScenarios, runScenario } from "./scenarios.js";
import { startSession } from "./session.js";
import { ONLY, COMPRESS, HEADFUL } from "./env.js";

const session = await startSession({ headless: !HEADFUL });
const recordings = [];

try {
  console.warn(`recording with ${session.browserInfo.name} ${session.browserInfo.version}`);

  for (const scenario of getScenarios()) {
    if (ONLY && !scenario.startsWith(ONLY)) {
      continue;
    }

    await new Promise(r => setTimeout(r, 1000));

    console.warn(`scenario ${scenario}: Start`);

    try {
      const { start, end } = await runScenario(session.steering, scenario);
      console.warn(`scenario ${scenario}: End`);

      await session.control.flushEvents();
      const events = session.control.eventsBetween(start, end);
      console.warn(`scenario ${scenario}: recorder ${events.length} events`);

      recordings.push(saveEvents(scenario, events, {
        compress: COMPRESS,
      }));
      saveBrowser(session.browserInfo, recordings);
    } catch(e) {
      console.warn(`scenario ${scenario}: Error`);
      throw e;
    }
  }
} finally {
  await session.close();
}
