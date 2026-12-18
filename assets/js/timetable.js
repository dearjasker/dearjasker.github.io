const zh = document.documentElement.lang.startsWith('zh');
const element = id => document.getElementById('plan-' + id);
const days = [...'一二三四五六日'];
const times = ['08:00–08:45','08:50–09:35','09:50–10:35','10:40–11:25','11:30–12:15','13:00–13:45','13:50–14:35','14:50–15:35','15:40–16:25','16:30–17:15','18:00–18:45','18:50–19:35','19:40–20:25','20:30–21:15'];
const term = element('term');
const week = element('week');
const mode = element('selection');
const search = element('search');
let saved = {};
try { saved = JSON.parse(localStorage.getItem('ecnu-timetable') || '{}'); } catch {}
let catalog = [];
let limit = 20;
const all = zh ? '不限' : 'All';
const campuses = ['闵行校区', '普陀校区', '中山北路校区'];
const filters = [
  ['dept', row => [row[3]]],
  ['teacher', row => (row[8] || '').split(/[、，,；;\n]+/).map(name => name.trim())],
  ['type', row => [row[12]]],
  ['credit', row => [row[7]]],
  ['day', row => sessions(row[9]).map(slot => days[slot.day])],
  ['campus', row => campuses.filter(campus => row[9]?.includes(campus))],
  ['count', row => [String(Math.sign(Number(row[5]) - Number(row[4])))]]
];
function refreshOptions() {
  const termRows = catalog.filter(row => row[0] === term.value);
  for (const [id, values] of filters) {
    const select = element(id);
    select.replaceChildren(new Option(all, ''));
    for (const value of [...new Set(termRows.flatMap(values).filter(Boolean))].sort()) {
      const label = id === 'count' ? ({
        '1': zh ? '超过容量' : 'Above capacity',
        '0': zh ? '等于容量' : 'At capacity',
        '-1': zh ? '低于容量' : 'Below capacity'
      })[value] : id === 'day' ? (zh ? '星期' + value : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][days.indexOf(value)]) : value;
      select.add(new Option(label || value, value));
    }
    select.dispatchEvent(new Event('optionsupdated'));
  }
}
const termStarts = {'1631': Date.UTC(2026, 8, 14), '1632': Date.UTC(2027, 1, 22)};
const weekLength = 7 * 86400000;
const weekFormat = new Intl.DateTimeFormat(document.documentElement.lang, {
  month: 'short', day: 'numeric', timeZone: 'UTC'
});
function refreshWeeks() {
  week.replaceChildren(new Option(zh ? '全部周次' : 'All weeks', ''));
  const start = termStarts[term.value];
  if (!start) return;
  for (let n = 1; n <= 18; n++) {
    const monday = start + (n - 1) * weekLength;
    const dates = weekFormat.format(monday) + '–' + weekFormat.format(monday + 6 * 86400000);
    const label = zh ? '第 ' + n + ' 周' : 'Week ' + n;
    week.add(new Option(label + ' · ' + dates + (n >= 17 ? (zh ? ' · 考试周' : ' · Exams') : ''), n));
  }
}
function setWeek(value) {
  week.value = value;
  element('week-note').textContent = '';
  render();
}
element('prev').addEventListener('click', () => setWeek(Math.max(1, Number(week.value) - 1)));
element('next').addEventListener('click', () => setWeek(Math.min(18, Number(week.value) + 1)));
element('today').addEventListener('click', () => {
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
  const n = Math.floor((Date.parse(date) - termStarts[term.value]) / weekLength) + 1;
  if (n >= 1 && n <= 18) setWeek(n);
  else element('week-note').textContent = zh ? '今天不在所选学期内。' : 'Today is outside the selected term.';
});

function sessions(text) {
  const slots = [];
  for (const part of (text || '').split(/[;；\n]+/)) {
    const match = part.match(/星期([一二三四五六日天])\s*第?\s*(\d+)(?:\s*[~～–—-]\s*(\d+))?\s*节/);
    if (!match) continue;
    const start = Number(match[2]);
    const end = Number(match[3] || match[2]);
    if (start < 1 || end < start || end > times.length) continue;
    const weeks = part.match(/([0-9,，~～–—-]+)周/)?.[1];
    slots.push({day: days.indexOf(match[1].replace('天', '日')), start, end, weeks, text: part.trim(), location: part.slice(match.index + match[0].length).trim().replace(/^[：:、,，\s]+/, '')});
  }
  return slots;
}

function meets(slot, n) {
  return !n || !slot.weeks || slot.weeks.split(/[,，]/).some(range => {
    const [first, last] = range.split(/[~～–—-]/).map(Number);
    return n >= first && n <= (last ?? first);
  });
}

function score(row) {
  const capacity = Number(row[4]);
  const difference = Number(row[5]) - capacity;
  if (capacity <= 0 || difference <= 0) return zh ? '意愿值不适用' : 'Preference score unavailable';
  const value = 5 * (1 + 2 * difference / capacity) * Math.log(difference);
  return value > 100 ? (zh ? '理论值超过 100，建议全部投入' : 'Above 100 · consider using all points')
    : (zh ? '参考意愿值 ' : 'Reference score ') + value.toFixed(2);
}

function identity(row) { return row[11] || row[6]; }
function selected() { return saved[term.value] || []; }
function update(rows) {
  saved[term.value] = rows;
  try { localStorage.setItem('ecnu-timetable', JSON.stringify(saved)); }
  catch { element('status').textContent = zh ? '浏览器无法保存课表。' : 'This browser could not save the timetable.'; }
  render();
}

function listItem(row, add) {
  const item = document.createElement('li');
  const label = [row[2], row[6], row[8], row[9]].filter(Boolean).join(' · ');
  const text = document.createElement('span');
  text.textContent = label;
  item.append(text);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = add ? (zh ? '添加' : 'Add') : (zh ? '移除' : 'Remove');
  button.addEventListener('click', () => update(add ? [...selected(), row] : selected().filter(other => identity(other) !== identity(row))));
  item.append(button);
  return item;
}

function renderCourseTable(id, courses) {
  const body = element(id);
  body.replaceChildren();
  if (!courses.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 6;
    cell.textContent = zh ? '暂无课程' : 'No courses';
    return;
  }
  for (const course of courses) {
    const row = body.insertRow();
    for (const value of [course[2], course[6], course[7], course[8], course[9]?.replace(/[;；]\s*/g, '\n')]) {
      row.insertCell().textContent = value || '—';
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = zh ? '移除' : 'Remove';
    remove.setAttribute('aria-label', remove.textContent + ' ' + course[2]);
    remove.addEventListener('click', () => update(selected().filter(other => identity(other) !== identity(course))));
    row.insertCell().append(remove);
  }
}

function render() {
  element('prev').disabled = !termStarts[term.value] || week.value === '1';
  element('next').disabled = !termStarts[term.value] || week.value === '18';
  const rows = selected();
  const credits = rows.reduce((total, row) => total + (Number(row[7]) || 0), 0);
  element('credits').textContent = (zh ? '本学期总学分 · ' : 'Total term credits · ') + Number(credits.toFixed(2));
  const key = search.value.trim().toLowerCase();
  const active = filters.map(([id, values]) => [element(id).value, values]).filter(([value]) => value);
  const results = catalog.filter(row => row[0] === term.value &&
    [row[1], row[2], row[6], row[8], row[9], row[10], row[12]].join(' ').toLowerCase().includes(key) &&
    active.every(([value, values]) => values(row).includes(value)) &&
    !rows.some(other => identity(other) === identity(row)));
  element('results').replaceChildren(...results.slice(0, limit).map(row => listItem(row, true)));
  element('more').hidden = results.length <= limit;
  const needsCapture = source.value === 'local' && !catalog.some(row => row[0] === term.value);
  element('local-guide').hidden = !needsCapture;
  element('status').textContent = needsCapture
    ? (zh ? '本地暂无所选学期的课程。' : 'No local courses for the selected term.')
    : (zh ? '匹配课程 · ' : 'Matches: ') + results.length;
  element('scores').hidden = !mode.checked;
  element('score-list').replaceChildren(...(mode.checked ? rows.map(row => {
    const item = document.createElement('tr');
    for (const value of [row[2], row[6], row[4], row[5], score(row)]) item.insertCell().textContent = value;
    return item;
  }) : []));
  renderCourseTable('selected', rows);
  const arranged = rows.map(row => ({row, slots: sessions(row[9])}));
  renderCourseTable('unscheduled', arranged.filter(item => !item.slots.length).map(item => item.row));
  const grid = element('grid');
  grid.replaceChildren();
  const head = grid.createTHead().insertRow();
  for (const label of [zh ? '节次' : 'Period', ...(zh ? days.map(day => '星期' + day) : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])]) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    head.append(cell);
  }
  const body = grid.createTBody();
  let conflict = false;
  times.forEach((time, index) => {
    const period = index + 1;
    const line = body.insertRow();
    line.insertCell().textContent = period + ' · ' + time;
    days.forEach((_, day) => {
      const cell = line.insertCell();
      const entries = arranged.flatMap(item => item.slots.filter(slot =>
        slot.day === day && slot.start <= period && slot.end >= period && meets(slot, Number(week.value)))
        .map(slot => ({...item, slot})));
      const overlap = entries.some((a, i) => entries.slice(i + 1).some(b => a.row !== b.row &&
        (week.value || Array.from({length: 25}, (_, n) => n + 1).some(n => meets(a.slot, n) && meets(b.slot, n)))));
      if (overlap) { cell.classList.add('plan-conflict'); conflict = true; }
      const byCourse = new Map();
      for (const {row, slot} of entries) {
        if (!byCourse.has(row)) byCourse.set(row, []);
        byCourse.get(row).push(slot);
      }
      for (const [row, slots] of byCourse) {
        const block = document.createElement('div');
        block.className = 'plan-block';
        const title = document.createElement('strong');
        title.textContent = row[2];
        block.append(title);
        const details = new Set();
        for (const slot of slots) {
          const place = slot.location || (zh ? '地点未公布' : 'Location unavailable');
          const weeks = slot.weeks && !week.value
            ? (zh ? slot.weeks + '周' : 'Weeks ' + slot.weeks) + ' · ' : '';
          details.add(weeks + place);
        }
        for (const detail of details) {
          const line = document.createElement('small');
          line.textContent = detail;
          block.append(line);
        }
        block.title = slots.map(slot => slot.text).join('\n');
        cell.append(block);
      }
    });
  });
  element('conflicts').textContent = conflict ? (zh ? '有课程时间冲突，已标出。' : 'Overlapping classes are highlighted.') : '';
}

for (const control of [week, mode]) control.addEventListener('input', render);
for (const control of [search, ...filters.map(([id]) => element(id))]) {
  control.addEventListener('input', () => { limit = 20; render(); });
}
term.addEventListener('change', () => { limit = 20; refreshOptions(); refreshWeeks(); setWeek(''); });
element('more').addEventListener('click', () => { limit += 20; render(); });

const source = element('source');
let localData;
let cloudData;
let loading;
const labels = {'1631': zh ? '2026 秋季学期' : 'Fall 2026', '1632': zh ? '2027 春季学期' : 'Spring 2027'};
function display(data) {
  const previous = term.value;
  catalog = Array.isArray(data?.courses) ? data.courses : [];
  const ids = [...new Set([...Object.keys(termStarts), ...catalog.map(row => row[0]), ...Object.keys(saved)])].sort().reverse();
  term.replaceChildren(...ids.map(id => new Option(labels[id] || id, id)));
  if (ids.includes(previous)) term.value = previous;
  element('week-note').textContent = '';
  refreshOptions();
  refreshWeeks();
  render();
  if (source.value === 'cloud' && !catalog.length) {
    element('status').textContent = zh ? '暂时无法读取云端课表。' : 'Cloud snapshot unavailable.';
  }
}
function switchSource() {
  if (source.value === 'local') {
    display(localData);
    window.dispatchEvent(new Event('ecnu-request-courses'));
    return;
  }
  display(cloudData);
  if (cloudData || loading) return;
  element('status').textContent = zh ? '正在读取云端课表…' : 'Loading cloud snapshot…';
  loading = fetch(document.querySelector('#planner').dataset.courses).then(response => {
    if (!response.ok) throw Error();
    return response.json();
  }).then(data => { cloudData = data; }).catch(() => {}).finally(() => {
    loading = null;
    if (source.value === 'cloud') display(cloudData);
  });
}
window.addEventListener('ecnu-courses', event => {
  try { localData = JSON.parse(event.detail); } catch { return; }
  if (source.value === 'local') display(localData);
});
for (const [id] of filters) searchableFilter(element(id), zh);
source.addEventListener('change', switchSource);
switchSource();
