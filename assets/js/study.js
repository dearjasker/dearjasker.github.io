const query = document.querySelector('#study-search');
const term = document.querySelector('#study-term');
const courses = [...document.querySelectorAll('.study-course')];
const empty = document.querySelector('#study-empty');
for (const option of [...term.options]) {
  if ([...term.options].find(other => other.value === option.value) !== option) option.remove();
}

function filterCourses() {
  const keyword = query.value.trim().toLowerCase();
  for (const course of courses) {
    course.hidden = !course.dataset.search.toLowerCase().includes(keyword) ||
      Boolean(term.value && course.dataset.term !== term.value);
  }
  empty.hidden = courses.some(course => !course.hidden);
}

query.addEventListener('input', filterCourses);
term.addEventListener('change', filterCourses);
filterCourses();
query.closest('.study-filters').hidden = false;
