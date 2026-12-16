import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

import { BROWSER_FILE_NAME, OUTPUT_PATH } from "./output.js";

function readEvents(recording) {
  let content = fs.readFileSync(path.join(OUTPUT_PATH, recording));
  if (recording.endsWith(".br")) {
    content = zlib.brotliDecompressSync(content);
  }
  return content
    .toString()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function hasDocumentId({ args: [details] }) {
  return typeof details?.documentId === "string" && details.documentId !== "";
}

function ratio(events) {
  return `${events.filter(hasDocumentId).length}/${events.length}`;
}

const { name, version, recordings } = JSON.parse(
  fs.readFileSync(path.join(OUTPUT_PATH, BROWSER_FILE_NAME)),
);
const summary = {};
const problems = [];

// Browsers do not put a documentId on every event: onBeforeNavigate and main_frame requests come before
// their document exists, and a request can outlive its document (Chrome sends a pagehide beacon that way).
// A committed navigation always has a document, so that is where a missing documentId means a broken recording.
for (const recording of recordings) {
  const events = readEvents(recording);
  const requests = events.filter(({ api }) => api === "webRequest");
  const subresourceRequests = requests.filter(({ args: [{ type }] }) => type !== "main_frame");
  const navigations = events.filter(({ api }) => api === "webNavigation");
  const committed = navigations.filter(({ event }) => event === "onCommitted");

  summary[recording] = {
    webRequest: ratio(requests),
    webNavigation: ratio(navigations),
    onCommitted: ratio(committed),
  };

  if (committed.length === 0) {
    problems.push(`${recording}: no webNavigation.onCommitted event`);
  } else if (!committed.every(hasDocumentId)) {
    problems.push(`${recording}: only ${ratio(committed)} webNavigation.onCommitted events carry a documentId`);
  }

  if (subresourceRequests.length > 0 && !requests.some(hasDocumentId)) {
    problems.push(
      `${recording}: no webRequest event carries a documentId, ${subresourceRequests.length} of them are not main_frame requests`,
    );
  }
}

console.log(`${name} ${version}, events carrying a documentId:`);
console.table(summary);

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
