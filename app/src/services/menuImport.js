// Reads a mess menu from a PDF or a photo and returns text for the menu box.
//   1. Typed PDF   → text straight from the file (pdf.js), no OCR needed.
//   2. Scan/photo  → OCR in the browser (Tesseract.js), no key needed.
//   3. If the proxy has an AI key, Gemma rewrites the text (plus page images,
//      which help with tables) into the exact "Monday / Lunch: ..." format.
// The student always reviews the result before it's saved.
import { APP_CONFIG } from '../config.js';

const PDFJS = 'https://unpkg.com/pdfjs-dist@4.10.38/build/';
const TESSERACT = 'https://unpkg.com/tesseract.js@5.1.1/dist/tesseract.min.js';
const MAX_PAGES = 3;
const proxyBase = () => new URL(APP_CONFIG.mcp.endpoint).origin;

let pdfjsPromise = null;
async function loadPdfJs() {
  pdfjsPromise ??= import(`${PDFJS}pdf.min.mjs`).then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
    return lib;
  });
  return pdfjsPromise;
}

let tesseractPromise = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  tesseractPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = TESSERACT;
    s.onload = () => resolve(window.Tesseract);
    s.onerror = () => { tesseractPromise = null; reject(new Error('Could not load the OCR engine (offline?)')); };
    document.head.append(s);
  });
  return tesseractPromise;
}

// Rebuild reading-order lines from pdf.js text items (group by y, sort by x).
function itemsToLines(items) {
  const rows = new Map();
  for (const it of items) {
    if (!it.str?.trim()) continue;
    const y = Math.round(it.transform[5] / 4) * 4;
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push({ x: it.transform[4], s: it.str.trim() });
  }
  return [...rows.entries()].sort((a, b) => b[0] - a[0])
    .map(([, cells]) => cells.sort((a, b) => a.x - b.x).map((c) => c.s).join('  '));
}

async function readPdf(file, onStatus) {
  onStatus('Opening PDF…');
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const lines = [];
  const images = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    const page = await doc.getPage(n);
    lines.push(...itemsToLines((await page.getTextContent()).items));
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = Object.assign(document.createElement('canvas'), { width: viewport.width, height: viewport.height });
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    images.push(canvas.toDataURL('image/png'));
  }
  return { text: lines.join('\n'), images };
}

const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(file);
});

async function ocr(images, onStatus) {
  const Tesseract = await loadTesseract();
  const out = [];
  for (const [i, img] of images.entries()) {
    const { data } = await Tesseract.recognize(img, 'eng', {
      logger: (m) => m.status === 'recognizing text' && onStatus(`Reading page ${i + 1} (OCR) ${Math.round(m.progress * 100)}%`),
    });
    out.push(data.text);
  }
  return out.join('\n');
}

export async function aiAvailable() {
  try {
    const res = await fetch(`${proxyBase()}/ai/status`);
    return res.ok && (await res.json()).available === true;
  } catch {
    return false;
  }
}

async function aiStructure(text, images) {
  const res = await fetch(`${proxyBase()}/ai/menu`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, images }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `AI request failed (${res.status})`);
  return body.text;
}

// Returns { text, method } where method says how it was read.
export async function readMenuFile(file, { useAi, onStatus = () => {} }) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!isPdf && !file.type.startsWith('image/')) throw new Error('Please drop a PDF or a photo (JPG/PNG).');
  if (file.size > 15 * 1024 * 1024) throw new Error('That file is over 15 MB. Try a smaller scan or one page.');

  let { text, images } = isPdf ? await readPdf(file, onStatus) : { text: '', images: [await fileToDataUrl(file)] };
  let method = 'PDF text';
  if (text.replace(/\s/g, '').length < 40) { // scanned PDF or photo: no real text layer
    text = await ocr(images, onStatus);
    method = 'OCR';
  }
  if (useAi) {
    onStatus('Tidying the menu with AI…');
    try {
      return { text: await aiStructure(text, images), method: `${method} + AI` };
    } catch (err) {
      return { text, method, warning: `AI step skipped: ${err.message}` };
    }
  }
  return { text, method };
}
