import {routes} from './demo.js';
import {t,lang} from './i18n.js';
import {icon,escape} from './ui.js';

export function searchMarkup(id='search-form',defaults={}){
  const all=new Map();
  routes.filter(r=>r.service==='public').flatMap(r=>r.stops).forEach(s=>all.set(s.id,s));
  return `<form class="search-card" id="${id}"><div class="search-title">${t('find_bus_title')}</div><div class="search-grid"><div class="field"><label for="${id}-from">${t('from')}</label><div class="input-wrap">${icon('pin',17)}<input id="${id}-from" name="from" list="${id}-stops" value="${escape(defaults.from||'')}" placeholder="${t('from_placeholder')}" autocomplete="off" required></div></div><button type="button" class="swap" aria-label="${t('swap')}">${icon('swap',17)}</button><div class="field"><label for="${id}-to">${t('to')}</label><div class="input-wrap">${icon('pin',17)}<input id="${id}-to" name="to" list="${id}-stops" value="${escape(defaults.to||'')}" placeholder="${t('to_placeholder')}" autocomplete="off" required></div></div><datalist id="${id}-stops">${[...all.values()].map(s=>`<option value="${escape(lang==='kn'?s.kn:s.en)}">${escape(lang==='kn'?s.en:s.kn)}</option>`).join('')}</datalist><button class="primary" type="submit">${icon('search',17)} ${t('search')}</button></div><p class="message" role="status" hidden></p></form>`;
}

export function wireSearch(id='search-form'){
  const form=document.getElementById(id),from=form.elements.from,to=form.elements.to;
  form.querySelector('.swap').addEventListener('click',()=>{[from.value,to.value]=[to.value,from.value]});
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const all=routes.filter(r=>r.service==='public').flatMap(r=>r.stops);
    const match=value=>{
      const q=value.trim().toLowerCase();
      if(!q)return null;
      return all.find(s=>[s.en,s.kn].some(x=>x.toLowerCase()===q))
        ||all.find(s=>[s.en,s.kn].some(x=>x.toLowerCase().startsWith(q)))
        ||all.find(s=>[s.en,s.kn].some(x=>x.toLowerCase().includes(q)));
    };
    const a=match(from.value),b=match(to.value);
    if(!a||!b){
      const m=form.querySelector('.message');
      m.hidden=false;
      m.textContent=t('select_stops');
      return;
    }
    location.href=`find.html?from=${encodeURIComponent(a.id)}&to=${encodeURIComponent(b.id)}`;
  });
}
