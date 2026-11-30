import {initI18n,t,lang} from './i18n.js';
import {mount,icon,escape,statusBadge} from './ui.js';
import {routes,getBuses} from './demo.js';
import {searchMarkup,wireSearch} from './search.js';
import {busStatus} from './status.js';
import {eta,formatEta} from './eta.js';
import {showBusDetails} from './details.js';

await initI18n();
const params=new URLSearchParams(location.search),a=params.get('from'),b=params.get('to'),all=routes.flatMap(r=>r.stops),from=all.find(s=>s.id===a),to=all.find(s=>s.id===b),name=s=>s?(lang==='kn'?s.kn:s.en):'';
const main=mount('find');
main.innerHTML=`<div class="wrap page"><div class="page-head"><div><div class="eyebrow">${t('find')}</div><h1>${t('find_bus_title')}</h1><p>${t('find_bus_desc')}</p></div></div>${searchMarkup('search-form',{from:name(from),to:name(to)})}<div class="results-layout"><section><div class="results-head"><h2>${t('results_title')}</h2><span>${t('showing')}</span></div><div id="results" aria-live="polite"></div></section><aside class="side-note"><span class="route-icon">${icon('shield',20)}</span><h3>${t('demo')}</h3><p>${t('demo_note')}. ${t('road_eta_note')}</p></aside></div></div>`;
document.querySelector('.search-card').style.marginTop='0';
wireSearch();

function matchingDirection(route,fromId,toId){
  const idxA=route.stops.findIndex(s=>s.id===fromId);
  const idxB=route.stops.findIndex(s=>s.id===toId);
  if(idxA<0||idxB<0||idxA===idxB)return null;
  return {direction:idxB>idxA?'outbound':'inbound',boardIndex:idxA};
}

function render(){
  const list=document.querySelector('#results');
  if(!a||!b){
    list.innerHTML=`<div class="panel empty"><span class="route-icon" style="margin:auto">${icon('search',20)}</span><h3>${t('find_bus_title')}</h3><p>${t('find_bus_desc')}</p></div>`;
    return;
  }
  const routeMatches=new Map();
  for(const r of routes.filter(r=>r.service==='public')){
    const m=matchingDirection(r,a,b);
    if(m)routeMatches.set(r.id,m);
  }
  const buses=getBuses()
    .filter(bus=>{
      const match=routeMatches.get(bus.route);
      return match&&(bus.direction||'outbound')===match.direction;
    })
    .map(bus=>{
      const match=routeMatches.get(bus.route);
      return {bus,mins:eta(bus,match.boardIndex)};
    })
    .filter(x=>x.mins!==null||['stale','breakdown'].includes(busStatus(x.bus)))
    .sort((x,y)=>(x.mins??1e9)-(y.mins??1e9));

  if(!buses.length){
    list.innerHTML=`<div class="panel empty"><h3>${t('no_buses')}</h3><p>${routeMatches.size?t('no_buses_desc'):t('reverse_error')}</p></div>`;
    return;
  }

  list.innerHTML=buses.map(({bus,mins})=>{
    const status=busStatus(bus);
    return `<article class="bus-card"><span class="route-icon">${icon('bus',22)}</span><div class="bus-info"><strong>${escape(bus.registration)}${bus.trackingMode==='gps'?` <span class="gps-tag">${t('gps_live_tag')}</span>`:''}</strong><p>${escape(bus.routeData.number)} · ${t(bus.routeData.type)} · ${t(bus.direction==='inbound'?'dir_inbound':'dir_outbound')}</p><p>${statusBadge(status)}</p></div><div class="bus-right"><strong>${formatEta(mins,t)}</strong><small>${status==='stale'?t('seen_ago').replace('{n}',3):t('updated')}</small></div><button class="card-button" data-bus="${escape(bus.id)}" aria-label="${t('details')} ${escape(bus.registration)}"></button></article>`;
  }).join('');

  list.querySelectorAll('[data-bus]').forEach(el=>el.onclick=()=>{
    const bus=getBuses().find(b=>b.id===el.dataset.bus);
    if(bus)showBusDetails(bus);
  });
}

render();
setInterval(render,3000);
window.addEventListener('mybus-update',render);
window.addEventListener('storage',render);
