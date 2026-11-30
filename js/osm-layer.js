import {lang,t} from './i18n.js';
import {escape} from './ui.js';
import {BAGALKOTE_BOUNDS} from './config.js';

let cachedGeoJson=null;
let loadingPromise=null;

export async function loadBagalkoteGeoJson(){
  if(cachedGeoJson)return cachedGeoJson;
  if(!loadingPromise){
    loadingPromise=fetch('./data/bagalkote-map.geojson')
      .then(r=>{if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json()})
      .then(data=>{cachedGeoJson=data;return data})
      .catch(err=>{loadingPromise=null;throw err});
  }
  return loadingPromise;
}

function featureLabel(props){
  const en=props.name||'';
  const kn=props.name_kn||'';
  if(lang==='kn')return kn||en;
  return en||kn;
}

function popupHtml(props){
  const en=props.name||'';
  const kn=props.name_kn||'';
  const title=en&&kn&&en!==kn?`${escape(en)} / ${escape(kn)}`:escape(en||kn);
  const sub=[];
  if(props.kind==='bus_station')sub.push(t('osm_bus_station'));
  else if(props.kind==='bus_stop')sub.push(t('osm_bus_stop'));
  else if(props.kind==='rail_station')sub.push(t('osm_rail_station'));
  else if(props.kind==='place'&&props.place)sub.push(props.place);
  else if(props.kind==='road'&&props.h)sub.push(props.ref?`${props.ref} · ${props.h}`:props.h);
  else if(props.kind==='water'&&props.w)sub.push(props.w);
  if(!title)return '';
  return `<strong>${title}</strong>${sub.length?`<br><small>${escape(sub.join(' · '))}</small>`:''}`;
}

function roadStyle(hw){
  switch(hw){
    case 'motorway':
    case 'motorway_link':
      return {color:'#e06d53',weight:3.5,opacity:0.95};
    case 'trunk':
    case 'trunk_link':
      return {color:'#ef9645',weight:3,opacity:0.95};
    case 'primary':
    case 'primary_link':
      return {color:'#f0bf4c',weight:2.5,opacity:0.95};
    case 'secondary':
    case 'secondary_link':
      return {color:'#d8b85a',weight:2,opacity:0.9};
    case 'tertiary':
    case 'tertiary_link':
      return {color:'#9fb0c2',weight:1.5,opacity:0.85};
    default:
      return {color:'#b7c4d1',weight:1,opacity:0.75};
  }
}

export async function createOsmMapController(map,{enabled=true,onStatus}={}){
  const L=window.L;
  if(!L||!map)return null;

  const renderer=L.canvas({padding:0.3});
  const baseGroup=L.layerGroup();
  const detailGroup=L.layerGroup();
  const streetGroup=L.layerGroup();
  const outlineGroup=L.layerGroup();

  L.rectangle(BAGALKOTE_BOUNDS,{
    color:'#007aff',
    weight:2,
    dashArray:'6 6',
    fillColor:'#007aff',
    fillOpacity:0.05,
    interactive:false
  }).addTo(outlineGroup);

  let active=enabled;
  let loaded=false;
  let data=null;

  function syncZoom(){
    if(!active){
      baseGroup.remove();
      detailGroup.remove();
      streetGroup.remove();
      outlineGroup.remove();
      return;
    }
    const z=map.getZoom();
    if(z<11)outlineGroup.addTo(map);
    else outlineGroup.remove();

    if(!loaded)return;
    baseGroup.addTo(map);
    if(z>=12)detailGroup.addTo(map);
    else detailGroup.remove();
    if(z>=14)streetGroup.addTo(map);
    else streetGroup.remove();
  }

  function buildLayers(fc){
    for(const f of fc.features){
      const p=f.properties||{};
      const html=popupHtml(p);

      if(p.kind==='water'){
        const layer=L.geoJSON(f,{
          renderer,
          style:{color:'#5da7e8',weight:1.5,fillColor:'#b4daf9',fillOpacity:0.55}
        });
        if(html)layer.bindPopup(html);
        layer.addTo(baseGroup);
      }else if(p.kind==='rail'){
        const layer=L.geoJSON(f,{
          renderer,
          style:{color:'#6c7a89',weight:1.8,dashArray:'5 5',opacity:0.8}
        });
        if(html)layer.bindPopup(html);
        layer.addTo(baseGroup);
      }else if(p.kind==='road'){
        const hw=p.h;
        const target=
          ['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link'].includes(hw)?baseGroup:
          ['tertiary','tertiary_link'].includes(hw)?detailGroup:
          streetGroup;
        const layer=L.geoJSON(f,{
          renderer,
          style:roadStyle(hw)
        });
        if(html)layer.bindPopup(html);
        layer.addTo(target);
      }else if(p.kind==='place'){
        const [lon,lat]=f.geometry.coordinates;
        const txt=featureLabel(p);
        if(!txt)continue;
        const isMajor=p.place==='city'||p.place==='town';
        const target=isMajor?baseGroup:p.place==='hamlet'?streetGroup:detailGroup;
        const cls=isMajor?'osm-place-label major':'osm-place-label';
        const m=L.marker([lat,lon],{
          icon:L.divIcon({
            className:cls,
            html:`<span>${escape(txt)}</span>`,
            iconSize:null
          })
        });
        if(html)m.bindPopup(html);
        m.addTo(target);
      }else if(p.kind==='bus_station'||p.kind==='bus_stop'||p.kind==='rail_station'){
        const [lon,lat]=f.geometry.coordinates;
        const isBusStation=p.kind==='bus_station';
        const isRail=p.kind==='rail_station';
        const m=L.circleMarker([lat,lon],{
          renderer,
          radius:isBusStation?7:5,
          color:'#fff',
          weight:2,
          fillColor:isRail?'#635bff':isBusStation?'#e05d26':'#007aff',
          fillOpacity:0.95
        });
        if(html)m.bindPopup(html);
        m.addTo(isBusStation?baseGroup:detailGroup);
      }
    }
    loaded=true;
    syncZoom();
  }

  map.on('zoomend',syncZoom);
  syncZoom();

  try{
    onStatus?.('loading');
    data=await loadBagalkoteGeoJson();
    buildLayers(data);
    onStatus?.('ready',data.features.length);
  }catch{
    onStatus?.('error');
  }

  return {
    setEnabled(next){
      active=Boolean(next);
      syncZoom();
    },
    isEnabled(){return active},
    getFeatureCount(){return data?data.features.length:0}
  };
}
