// PDF -> positioned text lines (and plain text). Uses pdf-parse's bundled pdf.js.
import pdf from 'pdf-parse/lib/pdf-parse.js';

/**
 * @returns {Promise<{lines: Array<{p:number,y:number,x:number,f:string,t:string}>, text:string, pages:number}>}
 */
export async function extractPdf(buffer) {
  const lines = [];
  let pageNo = 0;
  const data = await pdf(buffer, {
    pagerender: async (page) => {
      pageNo++;
      const content = await page.getTextContent();
      const rows = new Map();
      for (const it of content.items) {
        if (!it.str || !it.str.trim()) continue;
        const y = Math.round(it.transform[5]);
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push(it);
      }
      const ys = [...rows.keys()].sort((a, b) => b - a);
      const pageText = [];
      for (const y of ys) {
        const items = rows.get(y).sort((a, b) => a.transform[4] - b.transform[4]);
        const t = items.map((i) => i.str).join('').replace(/\s+/g, ' ').trim();
        if (!t) continue;
        lines.push({ p: pageNo, y, x: Math.round(items[0].transform[4]), f: items[0].fontName, t });
        pageText.push(t);
      }
      return pageText.join('\n');
    },
  });
  return { lines, text: data.text, pages: data.numpages };
}
