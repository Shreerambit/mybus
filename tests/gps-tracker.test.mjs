import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const storage=new Map();
globalThis.localStorage={
  getItem:k=>storage.get(k)??null,
  setItem:(k,v)=>storage.set(k,String(v)),
  removeItem:k=>storage.delete(k)
};
globalThis.window={dispatchEvent(){}};

const {routes,updateState,getBuses,resetDemo,nearestStopIndex}=await import('../js/demo.js');
const {normalizePosition,createGpsTracker,requestLocationAccess}=await import('../js/gps-tracker.js');
const {buildRoadIndex,snapWithIndex}=await import('../js/road-router.js');
const {busStatus}=await import('../js/status.js');

test('normalizePosition validates coordinates and converts m/s to km/h',()=>{
  assert.equal(normalizePosition(null),null);
  assert.equal(normalizePosition({latitude:120,longitude:75}),null);
  const ping=normalizePosition({latitude:16.1853166,longitude:75.6967919,accuracy:12.4,speed:10,heading:90.2},1700000000000,'p1');
  assert.deepEqual(ping,{
    id:'p1',
    lat:16.185317,
    lon:75.696792,
    accuracy:12,
    speedKmh:36,
    heading:90,
    recordedAt:1700000000000
  });
});

test('nearestStopIndex finds closest stop on route',()=>{
  const r=routes[0];
  assert.equal(nearestStopIndex(r.stops,r.stops[0].lat,r.stops[0].lon),0);
  assert.equal(nearestStopIndex(r.stops,r.stops.at(-1).lat,r.stops.at(-1).lon),r.stops.length-1);
});

test('driver phone GPS updates bus location and marks stale when old',()=>{
  resetDemo();
  const stop=routes[2].stops[3];
  updateState(s=>{
    s.driver={
      running:true,
      status:'on_time',
      started:Date.now(),
      route:'r3',
      mode:'gps',
      gps:{lat:stop.lat,lon:stop.lon,accuracy:14,speedKmh:34,heading:180,recordedAt:Date.now()}
    };
  });
  const bus=getBuses().find(b=>b.id==='driver-demo');
  assert.ok(bus);
  assert.equal(bus.trackingMode,'gps');
  assert.equal(bus.route,'r3');
  assert.equal(bus.lat,stop.lat);
  assert.equal(bus.lon,stop.lon);
  assert.equal(bus.index,3);
  assert.equal(busStatus(bus),'on_time');

  updateState(s=>{
    s.driver.gps.recordedAt=Date.now()-130000;
  });
  const staleBus=getBuses().find(b=>b.id==='driver-demo');
  assert.equal(busStatus(staleBus),'stale');
  resetDemo();
});

test('createGpsTracker buffers offline pings and flushes on reconnect',async ()=>{
  storage.clear();
  let watchCb=null,clearedId=null,online=false;
  const sent=[];
  const tracker=createGpsTracker({
    driverId:'DEMO-D-TEST',
    minIntervalMs:0,
    snapToRoad:false,
    isOnline:()=>online,
    sendPing:async ping=>{sent.push(ping.id)},
    geolocation:{
      watchPosition(cb){watchCb=cb;return 42},
      clearWatch(id){clearedId=id}
    }
  });

  assert.equal(tracker.start(),true);
  assert.equal(tracker.isActive(),true);
  await watchCb({coords:{latitude:16.1853,longitude:75.6968,accuracy:10,speed:5},timestamp:Date.now()});
  assert.equal(tracker.getQueuedCount(),1);
  assert.equal(sent.length,0);

  online=true;
  await tracker.flush();
  assert.equal(tracker.getQueuedCount(),0);
  assert.equal(sent.length,1);

  tracker.stop();
  assert.equal(clearedId,42);
  assert.equal(tracker.isActive(),false);
});

test('buildRoadIndex snaps nearby Bagalkote GPS coordinates onto OSM road geometry',()=>{
  const fc=JSON.parse(readFileSync(new URL('../data/bagalkote-map.geojson',import.meta.url),'utf8'));
  const idx=buildRoadIndex(fc);
  assert.ok(idx.segments.length>4000);
  // Vidyagiri Bus Stop in map.osm is on a road at 16.18179, 75.65878; offset slightly by ~20m
  const snapped=snapWithIndex(idx,16.18195,75.65882,75);
  assert.equal(snapped.snapped,true);
  assert.ok(snapped.snapDistM<=35);
  assert.ok(snapped.roadName.length>0);
  // Outside Bagalkote should not snap
  const outside=snapWithIndex(idx,12.9716,77.5946,75);
  assert.equal(outside.snapped,false);
});

test('requestLocationAccess handles granted and denied permission cleanly',async ()=>{
  const denied=await requestLocationAccess({
    geolocation:{
      getCurrentPosition(_ok,err){err({code:1})}
    }
  });
  assert.deepEqual(denied,{granted:false,reason:'permission_denied',ping:null});

  const granted=await requestLocationAccess({
    geolocation:{
      getCurrentPosition(ok){ok({coords:{latitude:12.9716,longitude:77.5946,accuracy:15,speed:2},timestamp:1700000000000})}
    }
  });
  assert.equal(granted.granted,true);
  assert.equal(granted.ping.lat,12.9716);
  assert.equal(granted.ping.accuracy,15);
});
