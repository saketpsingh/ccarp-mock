// Vercel serverless function wrapper for Express API
import { createApp } from '../server/src/app.js';
import { listBanks } from '../server/src/storage.js';

const app = createApp();

// Pre-warm: check if data exists
let initialized = false;
async function ensureInit() {
  if (initialized) return;
  const banks = await listBanks();
  console.log(`[vercel] Initialized with ${banks.length} pre-parsed banks`);
  initialized = true;
}

// Vercel serverless handler
export default async function handler(req, res) {
  await ensureInit();
  return app(req, res);
}
