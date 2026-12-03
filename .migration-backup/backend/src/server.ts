import { app } from './app.js';
import { config } from './config.js';
import { startDispatcher } from './lib/dispatch.js';
const server = app.listen(config.port, () => console.log(`Kannan API listening on :${config.port}`));
startDispatcher();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
