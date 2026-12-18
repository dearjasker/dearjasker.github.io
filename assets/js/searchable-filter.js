function searchableFilter(select, zh) {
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
