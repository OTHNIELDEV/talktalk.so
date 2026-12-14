import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { config } from './config.js';
import { createRepo } from './repo/index.js';
import { createExpressApp } from './app.js';
import { attachWsHub } from './chat/wsHub.js';

export function createAppServer({ sqlitePath, port = config.port } = {}) {
  const repo = createRepo({ sqlitePath });
  let wsHub = null;
  const app = createExpressApp(repo, { getWsHub: () => wsHub });
  const httpServer = http.createServer(app);
  wsHub = attachWsHub(httpServer, repo);

  return {
    app,
    httpServer,
    repo,
    wsHub,
    listen(listenPort = port, host = '127.0.0.1') {
      return new Promise((resolve) => {
        httpServer.listen(listenPort, host, () => {
          const addr = httpServer.address();
          resolve({ port: addr.port, host });
        });
      });
    },
    close() {
      return new Promise((resolve) => {
        wsHub.wss.close(() => {
          httpServer.close(() => {
            repo.close();
            resolve();
          });
        });
      });
    }
  };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const srv = createAppServer();
  srv.listen().then(({ port, host }) => {
    console.log(
      `[tt.so engine] ready on http://${host}:${port} (db=${srv.repo.engineType}, ai=${
        config.geminiApiKey ? 'gemini' : 'local-contextual'
      })`
    );
  });
}
