const zh = document.documentElement.lang.startsWith('zh');
const search = document.querySelector('#course-search');
const department = document.querySelector('#course-dept');
const term = document.querySelector('#course-term');
const count = document.querySelector('#course-count');
const status = document.querySelector('#course-status');
const rows = document.querySelector('#course-rows');
const teacherFilter = document.querySelector('#course-teacher');
const creditsFilter = document.querySelector('#course-credits');
const dayFilter = document.querySelector('#course-day');
const campusFilter = document.querySelector('#course-campus');
const previous = document.querySelector('#course-prev');
const next = document.querySelector('#course-next');
const pageIndicator = document.querySelector('#course-page');
const pageSizeInput = document.querySelector('#course-page-size');
let pageSize = 30;
try {
  const savedSize = Number(localStorage.getItem('ecnu-course-page-size'));
  if (Number.isInteger(savedSize) && savedSize >= 1 && savedSize <= 500) pageSize = savedSize;
} catch { /* Storage is optional. */ }
pageSizeInput.value = pageSize;
let page = 1;

const semesterLabels = {
  '1631': zh ? '2026 秋季学期' : 'Fall 2026',
  '1632': zh ? '2027 春季学期' : 'Spring 2027'
};
const weekdays = new Map([... '一二三四五六日'].map((day, index) => [
  '星期' + day, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][index]
]));
const campusNames = new Map([['闵行校区', 'Minhang'], ['普陀校区', 'Putuo'], ['中山北路校区', 'Zhongshan North Road']]);
const teachers = (value = '') => value.split(/[、，,；;\n]+/).map(name => name.trim()).filter(Boolean);
const typeFilter = document.querySelector('#course-type');
const options = [
  [typeFilter, course => [course[12]]],
  [term, course => [course[0]]],
  [department, course => [course[3]]],
  [teacherFilter, course => teachers(course[8])],
  [creditsFilter, course => [course[7]]],
  [dayFilter, course => [...weekdays.keys()].filter(day => course[9]?.includes(day)), weekdays],
  [campusFilter, course => [...campusNames.keys()].filter(campus => course[9]?.includes(campus)), campusNames]
];
let source = zh ? '演示数据' : 'Demo data';

let courses = [];
source = zh ? '暂无课程快照' : 'No course snapshot available';

function render() {
  const keyword = search.value.trim().toLocaleLowerCase();
  const active = new Map(options.map(([input]) => [input, input.value]));
  const matches = courses.filter(([semester, code, name, dept, limit, total, section, credits, teacher, schedule, sectionName, , courseType]) =>
    [code, name, section, sectionName, teacher, schedule, courseType].join(' ').toLocaleLowerCase().includes(keyword) &&
    (!active.get(typeFilter) || active.get(typeFilter) === courseType) &&
    (!active.get(department) || active.get(department) === dept) &&
    (!active.get(term) || active.get(term) === semester) &&
    (!active.get(teacherFilter) || teachers(teacher).includes(active.get(teacherFilter))) &&
    (!active.get(creditsFilter) || active.get(creditsFilter) === credits) &&
    (!active.get(dayFilter) || schedule?.includes(active.get(dayFilter))) &&
    (!active.get(campusFilter) || schedule?.includes(active.get(campusFilter))) &&
    (!count.value ||
      (count.value === 'over' && Number(total) > Number(limit)) ||
      (count.value === 'space' && Number(total) < Number(limit)) ||
      (count.value === 'full' && Number(total) === Number(limit)))
  );
  const fragment = document.createDocumentFragment();
  const lastPage = Math.max(1, Math.ceil(matches.length / pageSize));
  page = Math.min(page, lastPage);
  const start = (page - 1) * pageSize;
  for (const [offset, course] of matches.slice(start, start + pageSize).entries()) {
    const row = document.createElement('tr');
    row.insertCell().textContent = start + offset + 1;
    for (const index of [0, 2, 3, 12, 4, 5, 6, 7, 8, 9]) {
      const cell = row.insertCell();
      if (index === 5 && course[index] !== undefined) {
        const badge = document.createElement('span');
        badge.className = 'course-count';
        badge.classList.toggle('is-over', Number(course[5]) > Number(course[4]));
        badge.textContent = course[index];
        cell.append(badge);
      } else {
        if (index === 6 && course[index]) {
          const label = course[10]?.trim();
          cell.textContent = label && !/^(ELECTIVE|COMPULSORY|REQUIRED|OPTIONAL)(?:[；;,\s]+(?:ELECTIVE|COMPULSORY|REQUIRED|OPTIONAL))*$/i.test(label)
            ? label : course[index];
        } else {
          cell.textContent = (index === 0 ? semesterLabels[course[0]] : null) || course[index] || '—';
        }
      }
    }
    fragment.append(row);
  }
  rows.replaceChildren(fragment);
  previous.disabled = page === 1;
  next.disabled = page === lastPage;
  pageIndicator.textContent = matches.length
    ? (zh ? `第 ${page} / ${lastPage} 页` : `Page ${page} of ${lastPage}`)
    : (zh ? '无匹配课程' : 'No matching courses');
  status.textContent = zh ? source + ' · ' + matches.length + ' 条结果' : source + ' · Results: ' + matches.length;
}

function refreshFilters() {
  for (const [select, values, translations] of options) {
    const choices = [...new Set(courses.flatMap(values).filter(Boolean))].sort();
    select.replaceChildren(new Option(zh ? '不限' : 'All', ''));
    for (const value of choices) {
      const label = (select === term && semesterLabels[value]) ||
        (!zh && translations?.get(value)) || value;
      select.add(new Option(label, value));
    }
    select.dispatchEvent(new Event('optionsupdated'));
  }
  search.value = '';
  count.value = '';
  page = 1;
  render();
}

for (const control of [search, count, ...options.map(([select]) => select)]) {
  control.addEventListener('input', () => {
    page = 1;
    render();
  });
}
previous.addEventListener('click', () => { page -= 1; render(); });
next.addEventListener('click', () => { page += 1; render(); });
document.querySelector('#course-page-size-form').addEventListener('submit', event => {
  event.preventDefault();
  pageSize = pageSizeInput.valueAsNumber;
  page = 1;
  try { localStorage.setItem('ecnu-course-page-size', String(pageSize)); } catch { /* Storage is optional. */ }
  render();
});

const courseView = document.querySelector('#course-view');
const fullscreen = document.querySelector('#course-fullscreen');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement === courseView) await document.exitFullscreen();
    else await courseView.requestFullscreen();
  } catch {
    document.querySelector('#course-view-status').textContent = zh
      ? '无法进入或退出全屏。' : 'Could not change full-screen mode.';
  }
});
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === courseView;
  fullscreen.textContent = active ? (zh ? '退出全屏' : 'Exit full screen') : (zh ? '全屏' : 'Full screen');
  document.querySelector('#course-view-status').textContent = '';
});

document.querySelector('#course-reset').addEventListener('click', refreshFilters);
for (const [select] of options) {
  const wrapper = document.createElement('div');
  wrapper.className = 'course-select';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('div');
  panel.className = 'course-select-panel';
  panel.hidden = true;
  const query = document.createElement('input');
  query.type = 'search';
  query.placeholder = zh ? '搜索选项' : 'Search options';
  query.setAttribute('aria-label', query.placeholder);
  const list = document.createElement('div');
  list.className = 'course-select-options';
  const label = select.closest('label');
  const labelText = label.textContent.trim();
  toggle.setAttribute('aria-label', labelText);
  const field = document.createElement('div');
  field.className = 'course-filter-field';
  label.before(field);
  field.append(label, wrapper);
  wrapper.append(toggle, panel);
  panel.append(query, list);
  select.hidden = true;

  function close(restore = false) {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (restore) toggle.focus();
  }

  function renderOptions() {
    const keyword = query.value.trim().toLocaleLowerCase();
    const matches = Array.from(select.options).filter(option =>
      option.textContent.toLocaleLowerCase().includes(keyword));
    list.replaceChildren(...matches.map(option => {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = option.textContent;
      item.setAttribute('aria-pressed', String(option.selected));
      item.addEventListener('click', () => {
        select.value = option.value;
        select.dispatchEvent(new Event('input'));
        updateLabel();
        close(true);
      });
      return item;
    }));
    if (!matches.length) list.textContent = zh ? '没有匹配的选项' : 'No matching options';
  }

  function updateLabel() {
    const selected = select.selectedOptions[0]?.textContent ?? '';
    toggle.textContent = selected;
    toggle.setAttribute('aria-label', labelText + ' · ' + selected);
  }

  select.addEventListener('optionsupdated', updateLabel);
  query.addEventListener('input', renderOptions);
  toggle.addEventListener('click', () => {
    if (!panel.hidden) return close();
    query.value = '';
    renderOptions();
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    query.focus();
  });
  wrapper.addEventListener('keydown', event => {
    if (event.key === 'Escape') close(true);
    if (event.target === query && event.key === 'ArrowDown') {
      event.preventDefault();
      list.querySelector('button')?.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!wrapper.contains(event.target)) close();
  });
}
refreshFilters();

function applySnapshot(snapshot, shared = false) {
    if (!snapshot || snapshot.courses.length === 0) return;

    const time = new Date(snapshot.capturedAt).toLocaleString(document.documentElement.lang);

    const termTotals = snapshot.termTotals ?? {};
    const sectionsByTerm = new Map();
    let valid = !snapshot.partial;
    for (const [semester, , , , capacity, enrollment, section, , , , , recordId] of snapshot.courses) {
      const identity = recordId || section;
      if (!section || !/^\d+$/.test(capacity) || !/^\d+$/.test(enrollment)) valid = false;
      if (!sectionsByTerm.has(semester)) sectionsByTerm.set(semester, new Set());
      const sections = sectionsByTerm.get(semester);
      if (sections.has(identity)) valid = false;
      sections.add(identity);
    }
    const totals = Object.entries(termTotals);
    const complete = valid && totals.length >= 2 && sectionsByTerm.size === totals.length &&
      totals.every(([semester, total]) =>
        Number.isSafeInteger(total) && total > 0 && sectionsByTerm.get(semester)?.size === total
      );
    if (shared && !complete) return;
    courses = snapshot.courses;
    source = shared
      ? (zh ? '共享课表 · 采集于 ' : 'Shared courses · Captured ') + time
      : (zh ? '课程快照 · 采集于 ' : 'Course snapshot · Captured ') + time;
    if (!complete) {
      source = zh
        ? '不完整快照 · 尚未与教务系统核对本学期和下学期总数 · 采集于 ' + time
        : 'Incomplete snapshot · Current and next term totals not verified · Captured ' + time;
    }
    refreshFilters();
}
const sourcePicker = document.querySelector('#course-source');
let localSnapshot;
let requestVersion = 0;

window.addEventListener('ecnu-courses', event => {
  try {
    localSnapshot = JSON.parse(event.detail);
    if (sourcePicker.value === 'local') showLocal();
  } catch { /* Ignore invalid snapshots. */ }
});

function showLocal() {
  if (localSnapshot?.courses?.length) {
    applySnapshot(localSnapshot);
    return;
  }
  source = zh ? '请用浏览器扩展采集课表' : 'Capture courses with the browser extension';
  refreshFilters();
}

async function switchSource() {
  const version = ++requestVersion;
  courses = [];
  if (sourcePicker.value === 'local') {
    showLocal();
    window.dispatchEvent(new Event('ecnu-request-courses'));
    return;
  }
  source = zh ? '正在读取云端课表…' : 'Loading cloud snapshot…';
  refreshFilters();
  try {
    const response = await fetch(status.dataset.snapshot, {cache: 'no-store'});
    if (!response.ok) throw new Error('Unavailable');
    const snapshot = await response.json();
    if (version !== requestVersion) return;
    applySnapshot(snapshot, true);
    if (courses.length) return;
  } catch { /* Report the unavailable snapshot below. */ }
  if (version !== requestVersion) return;
  source = zh ? '云端课表暂不可用' : 'Cloud snapshot unavailable';
  refreshFilters();
}
sourcePicker.addEventListener('change', switchSource);
switchSource();
