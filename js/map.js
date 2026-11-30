import {initI18n,t,lang} from './i18n.js';
import {mount,icon,label,escape,statusBadge} from './ui.js';
import {routes,getBuses,routePolyline} from './demo.js';
import {busStatus} from './status.js';
import {eta,formatEta} from './eta.js';
import {MAP_CENTER,MAP_BOUNDS,BAGALKOTE_BOUNDS} from './config.js';
import {showBusDetails} from './details.js';
import {createOsmMapController,loadBagalkoteGeoJson} from './osm-layer.js';

await initI18n();
const main=mount('map');
main.innerHTML=`<div class="wrap page"><div class="page-head"><div><div class="eyebrow">${t('map')}</div><h1>${t('live_map')}</h1><p>${t('map_desc')}</p></div></div><div class="map-layout"><div class="map-box"><div id="map" aria-label="${t('map')}"></div><div class="map-floating">${t('demo_live')}<small>${t('map_sub')}</small></div></div><aside class="map-side"><div class="panel"><h2>${t('all_buses')}</h2><div class="chips" id="chips">${['all_buses','express','ordinary','airavat'].map((key,i)=>`<button class="chip ${i===0?'active':''}" data-type="${key}">${t(key)}</button>`).join('')}</div><div class="form-group"><label for="route-filter">${t('route')}</label><select id="route-filter"><option value="">${t('all_routes_label')}</option>${routes.filter(r=>r.service==='public').map(r=>`<option value="${r.id}">${escape(r.number)} · ${label(r)}</option>`).join('')}</select></div><button class="secondary full" id="locate">${icon('location',16)} ${t('my_location')}</button><p class="message" id="location-message" role="status"></p></div><div class="panel"><h2>${t('osm_map')}</h2><div class="form-group"><label for="place-search">${t('osm_search_label')}</label><input id="place-search" list="osm-places" placeholder="${t('osm_search_placeholder')}" autocomplete="off"><datalist id="osm-places"></datalist></div><div class="map-actions"><button class="secondary" id="focus-bagalkote" type="button">${t('focus_bagalkote')}</button><button class="secondary" id="focus-karnataka" type="button">${t('karnataka_view')}</button></div><div class="row"><span>${t('osm_layer')}</span><button class="toggle on" id="osm-toggle" type="button" role="switch" aria-checked="true" aria-label="${t('osm_layer')}"></button></div><p class="message" id="osm-status" role="status"></p></div><div class="panel"><div class="inline-title"><h2>${t('bus')}</h2><span class="status on_time">${t('demo')}</span></div><div id="bus-list"></div></div><div class="side-note"><h3>${t('stations')}</h3><p>${t('stations_note')} · ${t('verify')}</p></div></aside></div></div>`;

let selectedType='all_buses',selectedRoute='',map,markers=new Map(),accuracyCircles=new Map(),routeLayers=[],stopLayers=[],osmController=null,searchablePlaces=[];
const shared=new URLSearchParams(location.search).get('bus');

if(window.L){
  map=L.map('map',{maxBounds:MAP_BOUNDS,maxBoundsViscosity:1});
  if(shared)map.setView(MAP_CENTER,7);
  else map.fitBounds(BAGALKOTE_BOUNDS);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  map.on('zoomend',drawStops);

  const osmStatus=document.querySelector('#osm-status');
  createOsmMapController(map,{
    enabled:true,
    onStatus:(state,count)=>{
      if(state==='loading')osmStatus.textContent=t('osm_loading');
      else if(state==='ready'){
        osmStatus.textContent=t('osm_ready').replace('{n}',count.toLocaleString());
        populatePlaceSearch();
      }else if(state==='error')osmStatus.textContent=t('osm_error');
    }
  }).then(ctrl=>{osmController=ctrl;if(ctrl&&!osmToggle.classList.contains('on'))ctrl.setEnabled(false)});
}else{
  document.querySelector('#map').textContent=t('map_unavailable');
}

async function populatePlaceSearch(){
  try{
    const fc=await loadBagalkoteGeoJson();
    searchablePlaces=fc.features
      .filter(f=>['place','bus_station','bus_stop','rail_station'].includes(f.properties?.kind)&&(f.properties?.name||f.properties?.name_kn))
      .map(f=>({
        name:f.properties.name||f.properties.name_kn,
        name_kn:f.properties.name_kn||'',
        kind:f.properties.kind,
        lat:f.geometry.coordinates[1],
        lon:f.geometry.coordinates[0]
      }));
    const dl=document.querySelector('#osm-places');
    if(dl){
      dl.innerHTML=searchablePlaces.map(p=>{
        const primary=lang==='kn'?(p.name_kn||p.name):p.name;
        const alt=lang==='kn'?p.name:p.name_kn;
        return `<option value="${escape(primary)}">${escape(alt)}</option>`;
      }).join('');
    }
  }catch{}
}

function drawRouteLines(){
  if(!map)return;
  routeLayers.forEach(l=>l.remove());
  routeLayers=[];
  const activeRoutes=routes.filter(r=>r.service==='public'&&(selectedType==='all_buses'||r.type===selectedType)&&(!selectedRoute||r.id===selectedRoute));
  for(const r of activeRoutes){
    const pts=routePolyline(r);
    if(pts.length<2)continue;
    const focused=Boolean(selectedRoute&&r.id===selectedRoute);
    const line=L.polyline(pts,{
      color:focused?'#007aff':'#1a73e8',
      weight:focused?5:3,
      opacity:focused?0.9:0.45
    }).bindPopup(`<strong>${escape(r.number)}</strong> · ${label(r)}`).addTo(map);
    routeLayers.push(line);
  }
}

function drawStops(){
  if(!map)return;
  stopLayers.forEach(m=>m.remove());
  stopLayers=[];
  if(!selectedRoute&&map.getZoom()<12)return;
  const seen=new Set();
  for(const route of routes.filter(r=>r.service==='public'&&(!selectedRoute||r.id===selectedRoute))){
    for(const [index,stop] of route.stops.entries()){
      if(seen.has(stop.id))continue;
      seen.add(stop.id);
      const next=getBuses().filter(b=>b.route===route.id).map(b=>({b,e:eta(b,index)})).filter(x=>x.e!==null).sort((a,b)=>a.e-b.e).slice(0,3);
      const popup=`<strong>${escape(stop.en)} / ${escape(stop.kn)}</strong><br>${escape(stop.landmark_en)}<br>${next.map(x=>`${escape(x.b.registration)}: ${formatEta(x.e,t)}`).join('<br>')||t('no_buses')}`;
      stopLayers.push(L.circleMarker([stop.lat,stop.lon],{radius:selectedRoute?6:5,color:'#007aff',fillColor:'#fff',fillOpacity:1,weight:2}).bindPopup(popup).addTo(map));
    }
  }
}

function animateMarker(marker,target){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){marker.setLatLng(target);return}
  const from=marker.getLatLng(),start=performance.now();
  function frame(now){
    const p=Math.min(1,(now-start)/700),e=1-(1-p)**3;
    marker.setLatLng([from.lat+(target[0]-from.lat)*e,from.lng+(target[1]-from.lng)*e]);
    if(p<1)requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function render(){
  drawRouteLines();
  const buses=getBuses().filter(b=>b.routeData.service==='public'&&(selectedType==='all_buses'||b.routeData.type===selectedType)&&(!selectedRoute||b.route===selectedRoute));
  const list=document.querySelector('#bus-list');
  list.innerHTML=buses.map(b=>`<div class="mini-bus" role="button" tabindex="0" data-bus="${b.id}"><div><strong>${escape(b.registration)}${b.trackingMode==='gps'?` <span class="gps-tag">${t('gps_live_tag')}</span>`:''}</strong><small>${escape(b.routeData.number)} · ${t(b.routeData.type)}${b.roadName?` · ${escape(b.roadName)}`:''}</small></div>${statusBadge(busStatus(b))}</div>`).join('')||`<p>${t('no_buses')}</p>`;
  list.querySelectorAll('[data-bus]').forEach(el=>{
    const open=()=>{const b=getBuses().find(x=>x.id===el.dataset.bus);if(b){map?.panTo([b.lat,b.lon]);showBusDetails(b)}};
    el.onclick=open;
    el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
  });
  if(!map)return;
  let ids=new Set();
  for(const b of buses){
    ids.add(b.id);
    const status=busStatus(b),content=`<div class="map-marker ${status}">${escape(b.registration.slice(-4))}</div>`;
    const title=`${b.registration} · ${t(status)}${b.roadName?` · ${b.roadName}`:''}`;
    if(!markers.has(b.id)){
      const m=L.marker([b.lat,b.lon],{title,icon:L.divIcon({className:'',html:content,iconSize:[47,35],iconAnchor:[23,17]})}).addTo(map);
      m.on('click',()=>{const found=getBuses().find(x=>x.id===b.id);if(found)showBusDetails(found)});
      markers.set(b.id,m);
    }else{
      const m=markers.get(b.id);
      animateMarker(m,[b.lat,b.lon]);
      m.setIcon(L.divIcon({className:'',html:content,iconSize:[47,35],iconAnchor:[23,17]}));
      m.getElement()?.setAttribute('title',title);
    }
    if(b.trackingMode==='gps'&&Number.isFinite(b.accuracy)&&b.accuracy>0){
      const r=Math.min(500,b.accuracy);
      if(!accuracyCircles.has(b.id)){
        accuracyCircles.set(b.id,L.circle([b.lat,b.lon],{radius:r,color:'#007aff',weight:1,fillColor:'#007aff',fillOpacity:0.12,interactive:false}).addTo(map));
      }else{
        const c=accuracyCircles.get(b.id);
        c.setLatLng([b.lat,b.lon]);
        c.setRadius(r);
      }
    }else if(accuracyCircles.has(b.id)){
      accuracyCircles.get(b.id).remove();
      accuracyCircles.delete(b.id);
    }
  }
  for(const [id,marker] of markers)if(!ids.has(id)){marker.remove();markers.delete(id)}
  for(const [id,circle] of accuracyCircles)if(!ids.has(id)){circle.remove();accuracyCircles.delete(id)}
}

document.querySelectorAll('.chip').forEach(el=>el.onclick=()=>{
  selectedType=el.dataset.type;
  document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',c===el));
  render();
});

document.querySelector('#route-filter').onchange=e=>{
  selectedRoute=e.target.value;
  drawStops();
  render();
  if(map&&selectedRoute){
    const r=routes.find(x=>x.id===selectedRoute);
    const pts=r?routePolyline(r):[];
    if(pts.length)map.fitBounds(pts,{padding:[36,36]});
  }
};

document.querySelector('#place-search').addEventListener('change',e=>{
  const q=e.target.value.trim().toLowerCase();
  if(!q||!searchablePlaces.length)return;
  const hit=searchablePlaces.find(p=>p.name.toLowerCase()===q||p.name_kn.toLowerCase()===q)
    ||searchablePlaces.find(p=>p.name.toLowerCase().includes(q)||p.name_kn.toLowerCase().includes(q));
  if(hit&&map){
    map.setView([hit.lat,hit.lon],14);
    const title=hit.name_kn&&hit.name_kn!==hit.name?`${escape(hit.name)} / ${escape(hit.name_kn)}`:escape(hit.name);
    L.popup().setLatLng([hit.lat,hit.lon]).setContent(`<strong>${title}</strong>`).openOn(map);
  }
});

document.querySelector('#focus-bagalkote').onclick=()=>map?.fitBounds(BAGALKOTE_BOUNDS);
document.querySelector('#focus-karnataka').onclick=()=>map?.setView(MAP_CENTER,7);

const osmToggle=document.querySelector('#osm-toggle');
osmToggle.onclick=()=>{
  const next=!osmToggle.classList.contains('on');
  osmToggle.classList.toggle('on',next);
  osmToggle.setAttribute('aria-checked',String(next));
  osmController?.setEnabled(next);
};

document.querySelector('#locate').onclick=()=>{
  if(!confirm(t('location_explain')))return;
  if(!navigator.geolocation){document.querySelector('#location-message').textContent=t('location_error');return}
  navigator.geolocation.getCurrentPosition(p=>{
    const {latitude:lat,longitude:lon}=p.coords;
    if(lat<11.5||lat>18.5||lon<74||lon>78.6){document.querySelector('#location-message').textContent=t('location_error');return}
    map?.setView([lat,lon],14);
  },()=>document.querySelector('#location-message').textContent=t('location_error'));
};

drawStops();
render();
setInterval(render,2000);
window.addEventListener('mybus-update',render);
window.addEventListener('storage',render);

if(shared){
  const b=getBuses().find(x=>x.routeData.service==='public'&&x.registration===shared);
  if(b){map?.setView([b.lat,b.lon],12);showBusDetails(b)}
}
