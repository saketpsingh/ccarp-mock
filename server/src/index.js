import { createApp } from './app.js';
import { scanDir, PDF_DIR } from './importer.js';
import { DATA_DIR } from './storage.js';

const PORT = Number(process.env.PORT) || 4000;
const app = createApp();

app.listen(PORT, '127.0.0.1', async () => {
  console.log(`Mock-test server on http://localhost:${PORT}  (data: ${DATA_DIR})`);
  console.log(`Scanning ${PDF_DIR} for new PDFs...`);
  const { results, error } = await scanDir();
  if (error) console.warn(error);
  for (const r of results) {
    if (r.status === 'imported') console.log(`  imported  ${r.name}: ${r.bank.questionCount} questions, ${r.bank.warningCount} warnings`);
    else if (r.status === 'duplicate') console.log(`  skipped   ${r.name} (already imported)`);
    else console.warn(`  FAILED    ${r.name}: ${r.error}`);
  }
  if (!results.length) console.log('  no PDFs found');
});
