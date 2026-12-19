(() => {
const zh = document.documentElement.lang.startsWith('zh');
const agent = navigator.userAgent;
const browser = /Firefox\//i.test(agent) ? 'Firefox'
  : /Edg\//i.test(agent) ? 'Edge'
  : /OPR\//i.test(agent) ? 'Opera'
  : /Chrome\/|Chromium\//i.test(agent) ? 'Chrome / Chromium'
  : /Safari\//i.test(agent) ? 'Safari' : '';
const compatible = browser && browser !== 'Safari' && !/Android|iPhone|iPad/i.test(agent);
const browserLabel = document.querySelector('#course-browser');
if (browser) {
  browserLabel.textContent = (zh ? '检测到：' : 'Detected: ') + browser +
    (compatible ? '' : (zh ? ' · 请在支持加载此扩展的桌面浏览器中安装' : ' · Install in a supported desktop browser'));
}
if (compatible) {
  const recommended = document.querySelector(browser === 'Firefox' ? '#download-firefox' : '#download-chromium');
  recommended.parentElement.insertBefore(recommended, document.querySelector('#download-chromium'));
  recommended.classList.add('pill');
  recommended.textContent = zh ? '下载推荐安装包 ↓' : 'Download recommended package ↓';
}

})();
