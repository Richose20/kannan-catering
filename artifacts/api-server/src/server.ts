import { app } from './app.js';
import { config } from './config.js';
import { startDispatcher } from './lib/dispatch.js';
import { logger } from './lib/logger.js';
const server = app.listen(config.port, '0.0.0.0', () => logger.info({ port: config.port }, 'Kannan API listening'));
startDispatcher();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
