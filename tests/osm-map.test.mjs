import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BAGALKOTE_BOUNDS,BAGALKOTE_CENTER,MAP_BOUNDS} from '../js/config.js';

const storage=new Map();
globalThis.localStorage={
  getItem:k=>storage.get(k)??null,
  setItem:(k,v)=>storage.set(k,String(v)),
  removeItem:k=>storage.delete(k)
};
globalThis.document={documentElement:{lang:'en',classList:{toggle(){}},dataset:{}}};

const geoJsonText=readFileSync(new URL('../data/bagalkote-map.geojson',import.meta.url),'utf8');

const {initI18n}=await import('../js/i18n.js');
globalThis.fetch=async url=>{
  const p=String(url).includes('kn.json')?'../js/i18n/kn.json':'../js/i18n/en.json';
  return {ok:true,json:async ()=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'))};
};
await initI18n();
globalThis.fetch=async ()=>({ok:true,status:200,json:async ()=>JSON.parse(geoJsonText)});

const {createOsmMapController}=await import('../js/osm-layer.js');

test('Bagalkote OSM bounds fit inside Karnataka map bounds',()=>{
  assert.ok(BAGALKOTE_BOUNDS[0][0]>=MAP_BOUNDS[0][0]);
  assert.ok(BAGALKOTE_BOUNDS[0][1]>=MAP_BOUNDS[0][1]);
  assert.ok(BAGALKOTE_BOUNDS[1][0]<=MAP_BOUNDS[1][0]);
  assert.ok(BAGALKOTE_BOUNDS[1][1]<=MAP_BOUNDS[1][1]);
  assert.ok(BAGALKOTE_CENTER[0]>BAGALKOTE_BOUNDS[0][0]&&BAGALKOTE_CENTER[0]<BAGALKOTE_BOUNDS[1][0]);
});

test('bagalkote-map.geojson contains roads, places, water, and transit stops',()=>{
  const fc=JSON.parse(geoJsonText);
  assert.equal(fc.type,'FeatureCollection');
  assert.ok(fc.features.length>4000);
  const kinds=new Set(fc.features.map(f=>f.properties?.kind));
  assert.ok(kinds.has('road'));
  assert.ok(kinds.has('water'));
  assert.ok(kinds.has('rail'));
  assert.ok(kinds.has('place'));
  assert.ok(kinds.has('bus_station'));
  assert.ok(fc.features.some(f=>f.properties?.name==='Bagalkote'&&f.properties?.name_kn==='ಬಾಗಲಕೋಟೆ'));
});

test('createOsmMapController builds zoom-tiered Leaflet layers and toggles cleanly',async ()=>{
  const activeGroups=new Set();
  const makeGroup=()=>({
    items:[],
    addTo(){activeGroups.add(this);return this},
    remove(){activeGroups.delete(this);return this}
  });
  const makeLayer=()=>({
    bindPopup(){return this},
    addTo(g){g.items.push(this);return this}
  });
  globalThis.window={
    L:{
      canvas:()=>({}),
      layerGroup:makeGroup,
      rectangle:()=>makeLayer(),
      geoJSON:()=>makeLayer(),
      marker:()=>makeLayer(),
      circleMarker:()=>makeLayer(),
      divIcon:opts=>opts
    }
  };
  let zoom=11;
  const listeners={};
  const map={
    getZoom:()=>zoom,
    on:(ev,fn)=>{listeners[ev]=fn}
  };
  const statuses=[];
  const ctrl=await createOsmMapController(map,{
    enabled:true,
    onStatus:(s,n)=>statuses.push([s,n])
  });
  assert.equal(ctrl.getFeatureCount(),5083);
  assert.equal(ctrl.isEnabled(),true);
  assert.deepEqual(statuses,[['loading',undefined],['ready',5083]]);
  assert.equal(activeGroups.size,1);

  zoom=14;
  listeners.zoomend();
  assert.equal(activeGroups.size,3);

  ctrl.setEnabled(false);
  assert.equal(ctrl.isEnabled(),false);
  assert.equal(activeGroups.size,0);
});
