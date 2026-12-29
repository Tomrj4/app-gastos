import { parentPort, workerData } from "node:worker_threads";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

// PDF.js puede entregar fragmentos por columna. Ordenar primero por línea visual y luego por x.
type Fragment = { text: string; x: number; y: number; width: number };
export type PdfLine = {
  text: string;
  y: number;
  spans: { start: number; x: number; right: number }[];
};

function pageLines(parts: Fragment[]): PdfLine[] {
  const rows: Fragment[][] = [];
  for (const part of parts.sort((a, b) => b.y - a.y)) {
    const last = rows.at(-1);
    if (last?.[0] && last[0].y - part.y <= 2) last.push(part);
    else rows.push([part]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    const first = row[0];
    if (!first) throw new Error();
    const spans: PdfLine["spans"] = [];
    let text = "",
      right = 0;
    for (const part of row) {
      const value = part.text.trim();
      if (text && (part.x - right > 1.5 || part.text.startsWith(" ")) && !text.endsWith(" "))
        text += " ";
      right = part.x + part.width;
      spans.push({ start: text.length, x: part.x, right });
      text += value;
      if (part.text.endsWith(" ")) text += " ";
    }
    return { text: text.trimEnd(), y: first.y, spans };
  });
}

async function extract(data: Uint8Array) {
  const task = getDocument({
    data,
    verbosity: 0,
    stopAtErrors: true,
    disableFontFace: true,
    useWorkerFetch: false,
    useWasm: false,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100) throw new Error();
    const pages: PdfLine[][] = [];
    let chars = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      if (page.rotate !== 0) throw new Error();
      const { items } = await page.getTextContent();
      const parts: Fragment[] = [];
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        chars += item.str.length;
        if (chars > 2_000_000 || parts.length >= 20000) throw new Error();
        const x: number = item.transform[4],
          y: number = item.transform[5];
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(x + item.width))
          throw new Error();
        parts.push({ text: item.str.replace(/[\t\u00a0]/g, " "), x, y, width: item.width });
      }
      if (!parts.length) throw new Error();
      pages.push(pageLines(parts));
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

if (parentPort && workerData instanceof Uint8Array)
  parentPort.postMessage(await extract(workerData));
