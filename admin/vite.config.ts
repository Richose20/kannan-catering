import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Served under /admin/ next to the customer app on the same domain (single sign-in).
export default defineConfig({ base: process.env.VITE_BASE ?? '/portal/', build: { assetsInlineLimit: 400000 }, plugins: [react()], server: { port: 5173, host: true } });
