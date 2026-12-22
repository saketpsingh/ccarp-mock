import fs from 'fs';
import pdf from '../server/node_modules/pdf-parse/lib/pdf-parse.js';
const want = new Set(process.argv.slice(3).map(Number));
let n = 0;
await pdf(fs.readFileSync(process.argv[2]), {
  pagerender: async (page) => {
    n++;
    const c = await page.getTextContent();
    if (want.has(n)) {
      console.log('=== page', n);
      for (const it of c.items) {
        if (!it.str.trim()) continue;
        console.log(it.transform[5].toFixed(0).padStart(4), it.transform[4].toFixed(0).padStart(4), it.fontName, it.height?.toFixed(1), JSON.stringify(it.str.slice(0, 60)));
      }
    }
    return '';
  }
});
