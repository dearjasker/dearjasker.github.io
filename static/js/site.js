const themeButton=document.querySelector('#theme');themeButton?.addEventListener('click',()=>{const current=document.documentElement.dataset.theme;const dark=current==='dark'||(current==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);const next=dark?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('theme',next)}catch(e){}});const input=document.querySelector('#search');if(input){let index;const rows=[...document.querySelectorAll('.post-row')];input.addEventListener('input',async()=>{const q=input.value.toLocaleLowerCase().trim();try{index??=await fetch(input.dataset.index).then(r=>{if(!r.ok)throw Error();return r.json()})}catch(e){index=[]}let count=0;rows.forEach(row=>{const url=row.querySelector('.post-title').getAttribute('href');const item=index.find(x=>x.url===url);const text=item?JSON.stringify(item):row.textContent;const show=text.toLocaleLowerCase().includes(q);row.hidden=!show;if(show)count++});document.querySelector('#no-results').hidden=count>0})}
const progress=document.querySelector('.reading-progress');if(progress){const update=()=>{const total=document.documentElement.scrollHeight-innerHeight;progress.style.width=(total>0?Math.min(100,scrollY/total*100):100)+'%'};addEventListener('scroll',update,{passive:true});addEventListener('resize',update);update()}

const hero = document.querySelector('.hero');
const orb = hero?.querySelector('.orb');
const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

if (orb) {
  hero.addEventListener('pointermove', (event) => {
    if (!motion.matches || event.pointerType !== 'mouse') return;

    const bounds = hero.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    orb.style.setProperty('--orb-x', x * 28 + 'px');
    orb.style.setProperty('--orb-y', y * 22 + 'px');
    orb.style.setProperty('--orb-rotation', x * 14 + 'deg');
  });

  hero.addEventListener('pointerleave', () => {
    for (const property of ['--orb-x', '--orb-y', '--orb-rotation']) {
      orb.style.removeProperty(property);
    }
  });
}
