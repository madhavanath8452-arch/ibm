import { createScannerApp } from './app';
import { loadServerConfig } from './config';
import { ScannerDatabase } from './db/database';

const config = loadServerConfig();
const db = new ScannerDatabase(config.dbPath);
const app = createScannerApp({ db, config });

const server = app.listen(config.port, config.host, () => {
  console.log(
    `Cybersecurity Vulnerability Scanner API listening on http://${config.host}:${config.port}`
  );
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
