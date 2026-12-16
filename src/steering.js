export function createSteering(control) {
  return {
    navigateTo: (url) => control.send("navigate", { url }),
    click: (selector) => control.send("click", { selector }),
    getUrl: () => control.send("getUrl"),
    async waitUntil(condition, { timeout = 5000, interval = 100 } = {}) {
      const deadline = Date.now() + timeout;
      while (!(await condition())) {
        if (Date.now() > deadline) {
          throw new Error(`waitUntil condition not met within ${timeout}ms`);
        }
        await new Promise((r) => setTimeout(r, interval));
      }
    },
  };
}
