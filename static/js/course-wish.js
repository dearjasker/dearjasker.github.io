const wishZh = document.documentElement.lang.startsWith('zh');
const form = document.querySelector('#wish-form');
const capacity = document.querySelector('#capacity');
const applicants = document.querySelector('#applicants');
const result = document.querySelector('#wish-result');
const format = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 2 });

form.addEventListener('input', () => {
  result.value = '';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const alpha = capacity.valueAsNumber;
  const beta = applicants.valueAsNumber;

  if (!Number.isSafeInteger(alpha) || !Number.isSafeInteger(beta) || alpha < 1 || beta < 0) {
    result.value = (wishZh ? '请输入有效的整数人数。' : 'Enter valid whole numbers.');
    return;
  }

  const difference = beta - alpha;
  if (difference <= 0) {
    result.value = (wishZh ? '预选人数未超过人数上限，参考公式无定义。' : 'The reference formula is undefined when applicants do not exceed capacity.');
    return;
  }

  const score = 5 * (1 + 2 * (difference / alpha)) * Math.log(difference);
  if (score > 100) {
    result.value = (wishZh ? '理论所需意愿值已超过上限，建议全部投入。' : 'The theoretical score exceeds the limit. Consider using all available points.');
    return;
  }

  result.value = (wishZh ? '参考意愿值：' : 'Reference score: ') + format.format(score);
});
