const $events = document.getElementById('events');

let controlUrl;
let unsent = [];
let delivery = Promise.resolve();

function post(path, body) {
  return fetch(`${controlUrl}/${path}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

function flush() {
  delivery = delivery.then(async () => {
    if (unsent.length === 0) {
      return;
    }
    const batch = unsent;
    unsent = [];
    try {
      await post('events', batch);
    } catch (e) {
      unsent = batch.concat(unsent);
    }
  });
  return delivery;
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== 'event') {
    return;
  }
  const { event } = message;
  // talking to the control server must not end up in the recording
  if (controlUrl && event.api === 'webRequest' && event.args[0].url.startsWith(controlUrl)) {
    return;
  }
  const $event = document.createElement('p');
  $event.textContent = JSON.stringify(event);
  $events.prepend($event);
  if (controlUrl) {
    unsent.push(event);
    flush();
  }
});

// config.json is added by the runner, without it the page only displays events
const config = await fetch('config.json').then((response) => response.json()).catch(() => null);

if (config) {
  const recorder = await chrome.tabs.getCurrent();

  async function getSteeredTab() {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find(({ id }) => id !== recorder.id);
    if (!tab) {
      throw new Error('No tab left to steer');
    }
    return tab;
  }

  const commands = {
    async navigate({ url }) {
      const { id } = await getSteeredTab();
      const loaded = new Promise((resolve) => {
        let loading = false;
        function onUpdated(tabId, { status }) {
          if (tabId !== id) {
            return;
          }
          if (status === 'loading') {
            loading = true;
          } else if (status === 'complete' && loading) {
            chrome.tabs.onUpdated.removeListener(onUpdated);
            resolve();
          }
        }
        chrome.tabs.onUpdated.addListener(onUpdated);
      });
      await chrome.tabs.update(id, { url });
      await loaded;
    },
    async click({ selector }) {
      const { id } = await getSteeredTab();
      const [{ result: clicked }] = await chrome.scripting.executeScript({
        target: { tabId: id },
        args: [selector],
        func: (selector) => {
          const element = document.querySelector(selector);
          element?.click();
          return Boolean(element);
        },
      });
      if (!clicked) {
        throw new Error(`No element matches "${selector}"`);
      }
    },
    async getUrl() {
      const { url } = await getSteeredTab();
      return url;
    },
    async getBrowserInfo() {
      const { userAgent } = navigator;
      // Firefox only
      if (chrome.runtime.getBrowserInfo) {
        const { name, version, buildID } = await chrome.runtime.getBrowserInfo();
        return { name, version, buildId: buildID, userAgent };
      }
      // the user agent of Chrome carries the major version only
      const { fullVersionList } = await navigator.userAgentData.getHighEntropyValues(['fullVersionList']);
      const { brand, version } = fullVersionList.find(({ brand }) => brand === 'Chromium');
      return { name: brand, version, userAgent };
    },
    flush,
  };

  chrome.tabs.onRemoved.addListener(async (removedTabId) => {
    const tabs = await chrome.tabs.query({});
    if (tabs.every(({ id }) => id === recorder.id || id === removedTabId)) {
      post('idle');
    }
  });

  const { windowId } = await getSteeredTab();
  await chrome.windows.update(windowId, { focused: true });

  controlUrl = config.controlUrl;

  new EventSource(`${controlUrl}/commands`).addEventListener('message', async ({ data }) => {
    const { id, method, params } = JSON.parse(data);
    try {
      await post('results', { id, result: await commands[method](params) });
    } catch (e) {
      await post('results', { id, error: e.message });
    }
  });
}
