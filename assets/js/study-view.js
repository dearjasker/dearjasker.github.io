const zh = document.documentElement.lang.startsWith('zh');
const status = document.querySelector('#pdf-status');
const pages = document.querySelector('#pdf-pages');
const download = document.querySelector('#pdf-file');
const file = new URLSearchParams(location.search).get('file');
const valid = /^downloads\/study\/(?:[\w-]+\/)+[\w-]+\.pdf$/.test(file || '');
if (!valid) {
  status.textContent = zh ? '找不到资料。' : 'File not found.';
} else {
  const url = pages.dataset.root + file.slice('downloads/study/'.length);
  download.href = url;
  download.download = '';
  download.hidden = false;
  status.textContent = zh ? '正在加载 PDF…' : 'Loading PDF…';
  try {
    const library = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
    const pdfjs = await import(library + 'pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = library + 'pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument(url).promise;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({scale:1.7});
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.maxWidth = '100%';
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
