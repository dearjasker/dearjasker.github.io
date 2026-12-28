const zh = document.documentElement.lang.startsWith('zh');
const status = document.querySelector('#pdf-status');
const pages = document.querySelector('#pdf-pages');
const download = document.querySelector('#pdf-file');
const file = new URLSearchParams(location.search).get('file');
const record = [...document.querySelectorAll('.pdf-record')].find(item => item.dataset.file === file);
if (!record) {
  status.textContent = zh ? '找不到资料。' : 'File not found.';
} else {
  const url = pages.dataset.root + file.slice('downloads/study/'.length);
  document.querySelector('#pdf-title').textContent = record.dataset.name;
  const source = document.querySelector('#pdf-source');
  source.textContent = (zh ? '文件来源 · ECNU 学习资料 · ' : 'Source · ECNU Study Materials · ') + record.dataset.source;
  source.hidden = false;
  download.href = url;
  download.download = '';
  download.hidden = false;
  status.textContent = zh ? '正在加载 PDF…' : 'Loading PDF…';
  try {
    const library = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
    const pdfjs = await import(library + 'pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = library + 'pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({
      url,
      cMapUrl: new URL('../cmaps/', library).href,
      cMapPacked: true,
      standardFontDataUrl: new URL('../standard_fonts/', library).href,
      disableFontFace: true
    }).promise;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const natural = page.getViewport({scale:1});
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({scale:Math.min(2400, pages.clientWidth * density) / natural.width});
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = '100%';
      canvas.style.justifySelf = 'center';
      canvas.style.border = '1px solid var(--line)';
      canvas.style.height = 'auto';
      canvas.setAttribute('aria-label', zh ? '第 ' + number + ' 页' : 'Page ' + number);
      await page.render({canvasContext:canvas.getContext('2d'), viewport}).promise;
      pages.append(canvas);
    }
    status.textContent = '';
  } catch {
    status.textContent = zh ? 'PDF 预览加载失败，可下载原文件。' : 'Preview unavailable. You can download the PDF.';
  }
}
