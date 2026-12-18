const clock = document.querySelector('#site-clock');
const language = document.documentElement.lang;
const format = new Intl.DateTimeFormat(language, {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Shanghai'
});
function tick() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = format.format(now) + (language.startsWith('zh') ? '（北京时间）' : ' (Shanghai)');
}
tick();
setInterval(tick, 1000);
