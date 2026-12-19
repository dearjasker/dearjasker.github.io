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

function courseSlots(row) {
  return row[13] ? (row[13].slots ?? (row[13].slot ? [row[13].slot] : [])) : sessions(row[9]);
}

function score(row) {
  if (isCustom(row)) return '—';
  const capacity = Number(row[4]);
  const difference = Number(row[5]) - capacity;
  if (capacity <= 0 || difference <= 0) return zh ? '意愿值不适用' : 'Preference score unavailable';
  const value = 5 * (1 + 2 * difference / capacity) * Math.log(difference);
  return value > 100 ? (zh ? '理论值超过 100，建议全部投入' : 'Above 100 · consider using all points')
    : (zh ? '参考意愿值 ' : 'Reference score ') + value.toFixed(2);
}

function isCustom(row) { return String(row[11]).startsWith('custom-'); }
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
    const actions = row.insertCell();
    if (course[13] || !courseSlots(course).length) {
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = isCustom(course) ? (zh ? '编辑' : 'Edit') : (zh ? '设置时间' : 'Set time');
      edit.addEventListener('click', () => editCustomCourse(course));
      actions.append(edit);
    }
    actions.append(remove);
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
  const arranged = rows.map(row => ({row, slots: courseSlots(row)}));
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
  const previousCells = [];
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
      cell.dataset.column = day + 1;
      const signature = JSON.stringify([overlap, [...byCourse].map(([row, slots]) => [
        identity(row), [...new Set(slots.map(slot => JSON.stringify([week.value ? '' : slot.weeks, slot.location])))].sort()
      ])]);
      const previous = previousCells[day];
      if (byCourse.size && previous?.signature === signature) {
        previous.cell.rowSpan += 1;
        cell.remove();
        return;
      }
      previousCells[day] = {cell, signature};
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

const view = element('view');
const fullScreen = element('fullscreen');
const exportStatus = element('export-status');

function showFullscreen() {
  const expanded = document.fullscreenElement === view || view.classList.contains('plan-expanded');
  fullScreen.setAttribute('aria-pressed', String(expanded));
  fullScreen.textContent = expanded ? (zh ? '退出全屏' : 'Exit full screen') : (zh ? '全屏' : 'Full screen');
}
fullScreen.addEventListener('click', async () => {
  if (document.fullscreenElement === view) {
    await document.exitFullscreen();
  } else if (!view.classList.toggle('plan-expanded')) {
    fullScreen.focus();
  } else if (view.requestFullscreen) {
    try {
      await view.requestFullscreen();
      view.classList.remove('plan-expanded');
    } catch {}
  }
  showFullscreen();
});
document.addEventListener('fullscreenchange', showFullscreen);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && view.classList.contains('plan-expanded')) {
    view.classList.remove('plan-expanded');
    showFullscreen();
    fullScreen.focus();
  }
});

function downloadExport(blob, extension) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ECNU-' + term.value + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function calendarText(rows, termId, now) {
  const start = termStarts[termId];
  if (start === undefined) return '';
  const timestamp = value => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const escape = value => String(value || '').replace(/[\\,;]/g, '\\$&').replace(/\r?\n|\r/g, '\\n');
  const header = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cassian Lin//ECNU Timetable//EN', 'CALSCALE:GREGORIAN'];
  const events = new Map();
  for (const row of rows) {
    for (const slot of courseSlots(row)) {
      for (let n = 1; n <= 18; n++) {
        if (!meets(slot, n)) continue;
        const date = start + (n - 1) * weekLength + slot.day * 86400000;
        const clock = time => {
          const [hour, minute] = time.split(':').map(Number);
          return timestamp(date + ((hour - 8) * 60 + minute) * 60000);
        };
        const from = clock(times[slot.start - 1].split('–')[0]);
        const to = clock(times[slot.end - 1].split('–')[1]);
        const uid = [termId, identity(row), from, to].map(value => encodeURIComponent(value)).join('-');
        const event = events.get(uid) || {row, from, to, places: new Set()};
        if (slot.location) event.places.add(slot.location);
        events.set(uid, event);
      }
    }
  }
  if (!events.size) return '';
  const fold = line => {
    const encoder = new TextEncoder();
    let bytes = 0;
    let output = '';
    for (const character of line) {
      const size = encoder.encode(character).length;
      if (bytes + size > 75) {
        output += '\r\n ';
        bytes = 1;
      }
      output += character;
      bytes += size;
    }
    return output;
  };
  for (const [uid, {row, from, to, places}] of events) {
    header.push('BEGIN:VEVENT', 'UID:' + uid + '@dearjasker.github.io', 'DTSTAMP:' + timestamp(now),
      'DTSTART:' + from, 'DTEND:' + to, 'SUMMARY:' + escape(row[2]), 'LOCATION:' + escape([...places].join(' / ')), 'END:VEVENT');
  }
  return [...header, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

function exportCalendar(event) {
  const calendar = calendarText(selected(), term.value, Date.now());
  if (!calendar) {
    event.preventDefault();
    exportStatus.textContent = zh ? '所选学期暂无可导出的排课。' : 'No scheduled classes to export for this term.';
    return;
  }
  downloadExport(new Blob([calendar], {type:'text/calendar;charset=utf-8'}), '.ics');
  exportStatus.textContent = zh ? 'ICS 已下载。打开 Google 日历导入页面，选择该文件即可导入。'
    : 'ICS downloaded. Open Google Calendar’s import page and select the file.';
}

element('ics').addEventListener('click', exportCalendar);
element('google').addEventListener('click', exportCalendar);

element('png').addEventListener('click', () => {
  const grid = element('grid');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const columns = [135, ...days.map(() => 150)];
  const padding = 10;
  const lineHeight = 18;
  const font = '13px system-ui, sans-serif';
  ctx.font = font;
  function wrap(text, width) {
    const lines = [''];
    for (const char of text) {
      if (ctx.measureText(lines.at(-1) + char).width > width) lines.push(char);
      else lines[lines.length - 1] += char;
    }
    return lines;
  }
  const cardPadding = 8;
  const cardGap = 4;
  const cardHeight = card => card.length * lineHeight + 2 * cardPadding;
  const rows = [...grid.rows].map((row, rowIndex) => [...row.cells].map((cell, index) => {
    const column = rowIndex === 0 ? index : Number(cell.dataset.column || 0);
    const cards = [...cell.querySelectorAll('.plan-block')].map(block =>
      [...block.children].flatMap((part, partIndex) => {
        ctx.font = partIndex === 0 ? 'bold ' + font : font;
        return wrap(part.textContent, columns[column] - 2 * (cardGap + cardPadding))
          .map(text => ({text, bold: partIndex === 0}));
      }));
    ctx.font = font;
    return {
      column, span: cell.rowSpan, cards,
      lines: cards.length ? [] : wrap(cell.textContent, columns[column] - 2 * padding),
      conflict: cell.classList.contains('plan-conflict')
    };
  }));
  const heights = rows.map(() => 38);
  rows.forEach((row, index) => {
    for (const cell of row) {
      const needed = cell.cards.length
        ? cell.cards.reduce((sum, card) => sum + cardHeight(card) + cardGap, cardGap)
        : cell.lines.length * lineHeight + padding * 2;
      const available = heights.slice(index, index + cell.span).reduce((sum, value) => sum + value, 0);
      if (needed > available) {
        for (let offset = 0; offset < cell.span; offset++) {
          heights[index + offset] += Math.ceil((needed - available) / cell.span);
        }
      }
    }
  });
  const width = columns.reduce((sum, value) => sum + value, 0);
  const titleHeight = 72;
  const gridBottom = heights.reduce((sum, value) => sum + value, titleHeight);
  const height = gridBottom + 58;
  const scale = Math.min(2, 8192 / Math.max(width, height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#232a26';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(document.querySelector('.planner-heading h1').textContent, 14, 28);
  ctx.font = font;
  ctx.fillText([term.selectedOptions[0]?.text, week.selectedOptions[0]?.text, element('credits').textContent].join(' · '), 14, 52);
  let y = titleHeight;
  rows.forEach((row, rowIndex) => {
    row.forEach(({column, span, lines, cards, conflict}) => {
      const x = columns.slice(0, column).reduce((sum, value) => sum + value, 0);
      const cellWidth = columns[column];
      const cellHeight = heights.slice(rowIndex, rowIndex + span).reduce((sum, value) => sum + value, 0);
      ctx.fillStyle = conflict ? '#fbe7db' : rowIndex === 0 || column === 0 ? '#eeefe8' : '#fafaf7';
      ctx.fillRect(x, y, cellWidth, cellHeight);
      ctx.strokeStyle = '#d9ddd5';
      ctx.strokeRect(x + .5, y + .5, cellWidth - 1, cellHeight - 1);
      ctx.fillStyle = '#232a26';
      ctx.font = font;
      lines.forEach((line, index) => ctx.fillText(line, x + padding, y + padding + 13 + index * lineHeight));
      let top = y + cardGap;
      cards.forEach(card => {
        const boxHeight = cards.length === 1 ? cellHeight - 2 * cardGap : cardHeight(card);
        const left = x + cardGap;
        ctx.beginPath();
        ctx.roundRect(left, top, cellWidth - 2 * cardGap, boxHeight, 6);
        ctx.fillStyle = conflict ? '#fff2e9' : '#eeefe8';
        ctx.fill();
        ctx.strokeStyle = '#93aaa0';
        ctx.stroke();
        ctx.fillStyle = '#232a26';
        for (const [lineIndex, line] of card.entries()) {
          ctx.font = line.bold ? 'bold ' + font : font;
          ctx.fillText(line.text, left + cardPadding, top + cardPadding + 13 + lineIndex * lineHeight);
        }
        top += boxHeight + cardGap;
      });
    });
    y += heights[rowIndex];
  });
  const date = new Intl.DateTimeFormat(document.documentElement.lang, {dateStyle:'medium'}).format(new Date());
  const site = 'https://dearjasker.github.io' + (zh ? '' : '/en') + '/tools/timetable/';
  const dataSource = source.value === 'local'
    ? (zh ? '教务系统 · 扩展本地采集' : 'University portal · browser capture')
    : (zh ? '教务系统 · 云端课程快照' : 'University portal · cloud snapshot');
  ctx.font = font;
  ctx.fillStyle = '#46564e';
  ctx.fillText('Cassian Lin · ' + site, 14, gridBottom + 22);
  ctx.fillText((zh ? '下载日期 ' : 'Downloaded ') + date + '  ·  ' + (zh ? '数据来源 ' : 'Data source ') +
    dataSource + (selected().some(row => row[13]) ? (zh ? ' · 含手动排课' : ' · includes manual scheduling') : ''),
    14, gridBottom + 43);
  canvas.toBlob(blob => {
    if (blob) downloadExport(blob, '.png');
    exportStatus.textContent = blob ? '' : (zh ? '课表图片生成失败。' : 'Could not generate the timetable image.');
  }, 'image/png');
});

const custom = element('custom');
const customForm = element('custom-form');
const fields = customForm.elements;
const customStatus = element('custom-status');
const cancelEdit = element('custom-cancel');
let editingCourse;
const slotList = element('custom-slots');

function addSlot(slot = {}) {
  const entry = element('slot-template').content.firstElementChild.cloneNode(true);
  const field = name => entry.querySelector('[name="' + name + '"]');
  for (const name of ['start', 'end']) {
    times.forEach((time, index) => field(name).add(new Option((index + 1) + ' · ' + time, index + 1)));
    field(name).value = slot[name] ?? 1;
  }
  field('day').value = slot.day ?? 0;
  field('weeks').value = slot.weeks ?? '';
  field('location').value = slot.location ?? '';
  entry.querySelector('button').addEventListener('click', () => {
    entry.remove();
    element('add-slot').focus();
  });
  slotList.append(entry);
  return field('day');
}
function resetCustomForm() {
  editingCourse = undefined;
  customForm.reset();
  slotList.replaceChildren();
  for (const name of ['title', 'credits', 'teacher']) fields[name].readOnly = false;
  cancelEdit.hidden = true;
  customStatus.textContent = '';
}
function editCustomCourse(row) {
  resetCustomForm();
  editingCourse = row;
  fields.title.value = row[2];
  fields.credits.value = row[7];
  fields.teacher.value = row[8];
  fields.place.value = row[13]?.place ?? '';
  for (const name of ['title', 'credits', 'teacher']) fields[name].readOnly = !isCustom(row);
  const slots = courseSlots(row);
  customStatus.textContent = zh ? '正在编辑 · ' + row[2] : 'Editing · ' + row[2];
  cancelEdit.hidden = false;
  custom.open = true;
  if (slots.length) {
    slots.forEach(addSlot);
    slotList.querySelector('select').focus();
  } else {
    addSlot().focus();
  }
}
element('add-slot').addEventListener('click', () => addSlot().focus());
term.addEventListener('change', resetCustomForm);
cancelEdit.addEventListener('click', resetCustomForm);
customForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = fields.title.value.trim();
  if (!title) {
    customStatus.textContent = zh ? '请输入课程名称。' : 'Enter a course name.';
    fields.title.focus();
    return;
  }
  const place = fields.place.value.trim();
  const slots = [];
  for (const entry of slotList.children) {
    const field = name => entry.querySelector('[name="' + name + '"]');
    const day = Number(field('day').value);
    const start = Number(field('start').value);
    const end = Number(field('end').value);
    const weeks = field('weeks').value.replace(/\s/g, '').replace(/，/g, ',').replace(/[~～–—]/g, '-');
    const validWeeks = !weeks || weeks.split(',').every(range => {
      if (!/^\d{1,2}(-\d{1,2})?$/.test(range)) return false;
      const [first, last = first] = range.split('-').map(Number);
      return first >= 1 && last >= first && last <= 18;
    });
    if (end < start || !validWeeks) {
      customStatus.textContent = zh ? '请检查节次顺序和周次范围（1–18）。' : 'Check the period order and week range (1–18).';
      field(end < start ? 'end' : 'weeks').focus();
      return;
    }
    slots.push({day, start, end, weeks, location: field('location').value.trim() || place});
  }
  const description = slots.map(({day, start, end, weeks, location}) => {
    const periods = start === end ? String(start) : start + '–' + end;
    return [
      weeks ? (zh ? weeks + '周' : 'Weeks ' + weeks) : (zh ? '每周' : 'Every week'),
      zh ? '星期' + days[day] : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][day],
      zh ? periods + '节' : 'Periods ' + periods, location
    ].filter(Boolean).join(' · ');
  }).join('；') || place;
  const row = editingCourse?.slice() ?? [term.value, '', title, '', '', '', zh ? '自定义' : 'Custom',
    '', '', '', '', 'custom-' + crypto.randomUUID(), ''];
  if (isCustom(row)) {
    row[2] = title;
    row[7] = fields.credits.value;
    row[8] = fields.teacher.value.trim();
  }
  row[9] = description;
  row[13] = {slots, place};
  const rows = selected();
  update(editingCourse
    ? rows.map(other => identity(other) === identity(editingCourse) ? row : other)
    : [...rows, row]);
  resetCustomForm();
  customStatus.textContent = zh ? '已保存 · ' + title : 'Saved · ' + title;
});

{
  const importer = element('import-personal');
  const methods = element('add-method');
  const importStatus = element('import-status');
  methods.hidden = false;
  methods.addEventListener('change', event => {
    const importing = event.target.value === 'extension';
    element('import-guide').hidden = !importing;
    element('manual-controls').hidden = importing;
    element('custom').hidden = importing;
  });
  importer.addEventListener('click', () => {
    importStatus.textContent = zh ? '请先在教务个人课表页使用扩展采集，然后选择对应学期。'
      : 'First capture your timetable with the extension, then select its term here.';
    window.dispatchEvent(new Event('ecnu-request-timetable'));
  });
  window.addEventListener('ecnu-personal-timetable', event => {
    let payload;
    try { payload = JSON.parse(event.detail); } catch { return; }
    if (!Array.isArray(payload?.sections) || !payload.sections.length) return;
    if (term.value !== payload.semester) {
      importStatus.textContent = zh ? '请切换至采集时的学期再导入。' : 'Select the captured term before importing.';
      return;
    }
    const matches = new Map();
    const unmatched = new Set();
    for (const section of payload.sections) {
      const candidates = catalog.filter(row => row[0] === term.value && row[6].toUpperCase() === section);
      if (candidates.length === 1) matches.set(identity(candidates[0]), candidates[0]);
      else unmatched.add(section);
    }
    const rows = selected().slice();
    for (const [id, row] of matches) {
      if (!rows.some(other => identity(other) === id)) rows.push(row);
    }
    const count = rows.length - selected().length;
    const label = term.selectedOptions[0].text;
    const missing = unmatched.size ? (zh ? ' 未匹配：' : ' Unmatched: ') + [...unmatched].join('、') : '';
    if (!count) {
      importStatus.textContent = (zh ? '没有可新增的匹配课程。' : 'No new matching courses.') + missing;
      return;
    }
    if (!window.confirm((zh ? '将 ' + count + ' 个已匹配教学班添加到「' + label + '」？'
      : 'Add ' + count + ' matching sections to ' + label + '?') + missing)) return;
    update(rows);
    importStatus.textContent = (zh ? '已添加 ' + count + ' 个教学班。' : 'Added ' + count + ' sections.') + missing;
  });
}
