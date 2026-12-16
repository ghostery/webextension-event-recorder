import http from "node:http";
import crypto from "node:crypto";
import { json } from "node:stream/consumers";

const CONNECT_TIMEOUT = 60_000;
const COMMAND_TIMEOUT = 30_000;
const KEEP_ALIVE_INTERVAL = 15_000;

function timeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export async function startControlServer() {
  const token = crypto.randomUUID();
  const events = [];
  const pendingCommands = new Map();
  const connected = Promise.withResolvers();
  const idle = Promise.withResolvers();
  let commandStream;
  let lastCommandId = 0;

  const server = http.createServer(async (req, res) => {
    switch (`${req.method} ${req.url}`) {
      case `GET /${token}/commands`:
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-store",
        });
        res.flushHeaders();
        commandStream = res;
        connected.resolve();
        return;
      case `POST /${token}/events`:
        events.push(...(await json(req)));
        break;
      case `POST /${token}/results`: {
        const { id, result, error } = await json(req);
        const command = pendingCommands.get(id);
        if (error) {
          command?.reject(new Error(error));
        } else {
          command?.resolve(result);
        }
        break;
      }
      case `POST /${token}/idle`:
        idle.resolve();
        break;
      default:
        res.statusCode = 404;
    }
    res.end();
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  // Firefox drops responses that stay silent for network.http.response.timeout
  const keepAlive = setInterval(() => {
    commandStream?.write(": keep-alive\n\n");
  }, KEEP_ALIVE_INTERVAL);

  async function send(method, params = {}) {
    const id = ++lastCommandId;
    const command = Promise.withResolvers();
    pendingCommands.set(id, command);
    commandStream.write(`data: ${JSON.stringify({ id, method, params })}\n\n`);
    try {
      return await timeout(command.promise, COMMAND_TIMEOUT, `Command "${method}" timed out`);
    } finally {
      pendingCommands.delete(id);
    }
  }

  return {
    url: `http://127.0.0.1:${server.address().port}/${token}`,
    idle: idle.promise,
    send,
    waitForExtension() {
      return timeout(connected.promise, CONNECT_TIMEOUT, "Extension did not connect to the control server");
    },
    // events travel asynchronously, a round trip guarantees that all sent before it have arrived
    async flushEvents() {
      await send("flush");
    },
    eventsBetween(start, end) {
      return events.filter((event) => event.startedAt > start && event.startedAt < end);
    },
    async close() {
      clearInterval(keepAlive);
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
