import fs from 'node:fs';
import { parsePdf } from './index.js';

const [, , pdfPath, outPath] = process.argv;
if (!pdfPath) {
  console.error('Usage: npm run parse -- <pdf> [out.json]');
  process.exit(1);
}
const result = await parsePdf(fs.readFileSync(pdfPath));
if (outPath) fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
const count = (fn) => result.questions.reduce((m, q) => ((m[fn(q)] = (m[fn(q)] || 0) + 1), m), {});
console.log(`parser: ${result.parser}  pages: ${result.pages}  questions: ${result.questions.length}`);
console.log('types:', count((q) => q.type));
console.log('categories:', count((q) => q.category || 'Uncategorized'));
console.log(`warnings: ${result.warnings.length}`);
for (const w of result.warnings) console.log(`  [${w.code}] Q${w.number ?? '-'}: ${w.message}`);
if (outPath) console.log(`written -> ${outPath}`);
