import {t,lang} from './i18n.js';
import {icon,label,escape,showSheet,statusBadge} from './ui.js';
import {busStatus} from './status.js';
import {routePolyline} from './demo.js';
import {BAGALKOTE_BOUNDS} from './config.js';
import {createOsmMapController} from './osm-layer.js';

function inBagalkote(lat,lon){
  return lat>=BAGALKOTE_BOUNDS[0][0]-0.1&&lat<=BAGALKOTE_BOUNDS[1][0]+0.1&&lon>=BAGALKOTE_BOUNDS[0][1]-0.1&&lon<=BAGALKOTE_BOUNDS[1][1]+0.1;
}

export function showBusDetails(bus){
  const status=busStatus(bus),route=bus.routeData;
  const inbound=bus.direction==='inbound';
  const upcomingStops=inbound
    ?route.stops.slice(0,Math.max(1,bus.index+1)).reverse()
    :route.stops.slice(Math.min(bus.index+1,route.stops.length-1));
  const gpsInfo=bus.trackingMode==='gps'
    ?`<p><strong>${t('gps_live_tag')}</strong> · ${t('gps_speed')}: ${Math.round(bus.speed||0)} km/h${bus.accuracy!=null?` · ${t('gps_accuracy')}: ±${bus.accuracy} m`:''}${bus.snappedToRoad&&bus.roadName?` · ${t('gps_on_road')}: ${escape(bus.roadName)}`:''}</p>`
    :'';

  showSheet(`<div class="eyebrow">${t('route_label')} · ${escape(route.number)} · ${t(inbound?'dir_inbound':'dir_outbound')}</div><h2>${escape(bus.registration)}</h2><p>${label(route)} · ${t(route.type)}</p>${statusBadge(status)} ${bus.reason?`<p>${t('reason')}: ${t(bus.reason)}</p>`:''}${gpsInfo}<div id="detail-map" style="height:190px;border-radius:10px;margin-top:18px;background:#e7f0e6"></div><h3 style="font-size:.85rem;margin-top:20px">${t('upcoming')}</h3><div class="stop-list">${upcomingStops.map(s=>`<div class="stop-item">${label(s)}</div>`).join('')}</div><p>${route.segments?t('road_eta_note'):t('demo_eta')}</p><button class="secondary full" id="share-bus">${t('share')} ${icon('arrow',16)}</button><p class="message" id="share-message" role="status"></p>`);

  if(window.L){
    const m=L.map('detail-map',{zoomControl:false,attributionControl:true}).setView([bus.lat,bus.lon],12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(m);
    if(inBagalkote(bus.lat,bus.lon))createOsmMapController(m,{enabled:true});
    const pts=routePolyline(route);
    L.polyline(pts.length?pts:route.stops.map(s=>[s.lat,s.lon]),{color:'#007aff',weight:3}).addTo(m);
    L.circleMarker([bus.lat,bus.lon],{radius:8,color:'#fff',weight:3,fillColor:'#007aff',fillOpacity:1}).addTo(m);
    setTimeout(()=>m.invalidateSize(),100);
  }

  document.querySelector('#share-bus').onclick=async()=>{
    const url=new URL('map.html',location.href);
    url.searchParams.set('bus',bus.registration);
    try{await navigator.clipboard.writeText(url.href);document.querySelector('#share-message').textContent=t('copied')}
    catch{document.querySelector('#share-message').textContent=t('copy_error')+' '+url.href}
  };
}
