import {dist,segmentDistance} from './demo.js';
import {busStatus} from './status.js';

// Distance follows road geometry where available, falling back to stop-sequence segments.
export function routeDistance(bus,stopIndex){
  const stops=bus.routeData.stops;
  const inbound=bus.direction==='inbound';
  if(inbound){
    if(stopIndex>bus.index)return null;
    if(stopIndex===bus.index)return bus.progress===0?0:null;
    let d=dist({lat:bus.lat,lon:bus.lon},stops[bus.index-1]);
    for(let i=bus.index-2;i>=stopIndex;i--)d+=segmentDistance(bus.routeData,i);
    return d;
  }
  if(stopIndex<bus.index)return null;
  if(stopIndex===bus.index)return bus.progress===0?0:null;
  let d=dist({lat:bus.lat,lon:bus.lon},stops[bus.index+1]);
  for(let i=bus.index+1;i<stopIndex;i++)d+=segmentDistance(bus.routeData,i);
  return d;
}

export function eta(bus,index){
  if(['stale','breakdown','cancelled','completed','not_started'].includes(busStatus(bus)))return null;
  const d=routeDistance(bus,index);
  if(d===null)return null;
  const speed=Math.min(40,Math.max(5,Number(bus.averageSpeedKmh)||20));
  return d/(speed*1000/60);
}

export function formatEta(minutes,t){
  if(minutes==null)return '—';
  return minutes<1?t('arriving'):t('min_away').replace('{n}',Math.round(minutes));
}
