# WebExension Event Recorder

WebExtension Event Recorder is a browser automation tool that records series of `events` that a web-extension would receive.

## How it works

No WebDriver is involved, as websites can detect it. The browser is started as a regular process with the recorder extension loaded:

* the runner starts a control server on `127.0.0.1` and launches the browser,

* the extension opens its recorder page, which connects to the control server,

* the control server streams steering commands (navigate, click, ...) which the extension executes with regular WebExtension APIs,

* the extension sends every recorded event back to the control server, which writes them to `output`.

## Browser versions

Recordings do not depend on the browsers installed on the machine. Every run resolves the latest stable release of the browser and downloads it with `@puppeteer/browsers` to `node_modules/.cache/browsers`, unless it is already there:

* Chrome scenarios run in Chrome for Testing, as branded Chrome no longer accepts `--load-extension`,

* Firefox scenarios run in the Firefox release published on `archive.mozilla.org`, where the extension is installed as a temporary add-on. Unpacking it needs `xz` on Linux.

Use `--binary <PATH>` to record with another build.

Every run asks the running browser for its name and exact version and saves them to `output/browser_<BROWSER>.json`, together with the names of the recordings made by that run. The events logs stay free of anything but events. Releases get the file uploaded next to the recordings.

## Prepare

Install dependencies with `npm ci`.

## Re-play scenarios

You can re-play scripted `scenariors` of browser interactions:

* from Chrome: `npm run start.chrome`

* from Firefox  `npm run start.firefox`

### Options

`--only <SCENARIOR PREFIX>` allows to run scenariors that start with file names starting with given prefix

`--headful` shows the browser window, by default scenariors run headless

`--binary <PATH>` uses given browser binary

`--compress` saves the output compressed with brotli

### Writing scenariors

A scenarior is a module with a default export `async function (browser, scenarioName)`. The `browser` steers the first tab that is not the recorder:

* `browser.navigateTo(url)` navigates and waits for the page to load

* `browser.click(selector)` clicks the first element matching the selector

* `browser.getUrl()` returns the current url

* `browser.waitUntil(condition)` waits until the async `condition` returns a truthy value

## Manual recordings

To record events from manually controlled session use:

* for Chrome: `npm run record.chrome -- --scenario <NAME>`

* for Firefox: `npm run record.firefox -- --scenario <NAME>`

Recording session will end once all tabs other than the recorder are closed, or the browser is quit.

## Checking recordings

`npm run check.chrome` and `npm run check.firefox` read the recordings listed in `output/browser_<BROWSER>.json` and fail if:

* a recording has no `webNavigation.onCommitted` event, or one without a `documentId`,

* a recording has requests other than `main_frame` ones, but no `webRequest` event with a `documentId`.

Not every event has a `documentId` in a healthy recording: `webNavigation.onBeforeNavigate` and `main_frame` requests never do, and neither do requests that outlive their document, like a beacon sent on `pagehide` in Chrome.

Both workflows run the checks after recording, so a release never gets recordings that fail them.

## What a website can still notice

* a steered navigation is not a typed one: Chrome sends it with `Sec-Fetch-Site: cross-site`, Firefox with `Sec-Fetch-Site: same-origin`, both without `Sec-Fetch-User`, and Chrome reports the `link` transition type,

* a steered click is synthetic, its event has `isTrusted` set to `false`,

* headless Chrome announces itself as `HeadlessChrome` in the user agent, use `--headful` against real websites,

* Chrome for Testing has no `Google Chrome` brand in its client hints.
