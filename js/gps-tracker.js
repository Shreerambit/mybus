import {GPS_INTERVAL_MS} from './config.js';
import {nearestStopIndex} from './demo.js';
import {enqueue,flushQueue,readQueue} from './offline-queue.js';
import {snapPointToRoad} from './road-router.js';

export {nearestStopIndex};

export const MAX_VALID_GPS_ACCURACY_M=500;

export function normalizePosition(coords,timestamp=Date.now(),id=(globalThis.crypto?.randomUUID?.()||`${timestamp}-${Math.random().toString(36).slice(2,8)}`)){
  if(!coords)return null;
  const lat=Number(coords.latitude),lon=Number(coords.longitude);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180)return null;
  const accuracy=Number.isFinite(coords.accuracy)?Math.round(coords.accuracy):null;
  const speedMs=Number.isFinite(coords.speed)&&coords.speed>=0?coords.speed:0;
  const speedKmh=Math.round(speedMs*3.6*10)/10;
  const heading=Number.isFinite(coords.heading)&&coords.heading>=0&&coords.heading<=360?Math.round(coords.heading):null;
  return {
    id,
    lat:Math.round(lat*1e6)/1e6,
    lon:Math.round(lon*1e6)/1e6,
    accuracy,
    speedKmh,
    heading,
    recordedAt:Number.isFinite(timestamp)?timestamp:Date.now()
  };
}

export function isCoarseLocation(ping,maxAccuracyM=MAX_VALID_GPS_ACCURACY_M){
  return Boolean(ping&&Number.isFinite(ping.accuracy)&&ping.accuracy>maxAccuracyM);
}

export function mapGeoError(err){
  const code=err?.code;
  return code===1?'permission_denied':code===2?'position_unavailable':code===3?'timeout':'unknown';
}

export function requestLocationAccess({
  geolocation=globalThis.navigator?.geolocation,
  timeout=10000,
  maxAccuracyM=MAX_VALID_GPS_ACCURACY_M
}={}){
  if(globalThis.isSecureContext===false){
    return Promise.resolve({granted:false,reason:'insecure_context',ping:null});
  }
  if(!geolocation||typeof geolocation.getCurrentPosition!=='function'){
    return Promise.resolve({granted:false,reason:'unsupported',ping:null});
  }
  return new Promise(resolve=>{
    geolocation.getCurrentPosition(
      async pos=>{
        const base=normalizePosition(pos?.coords,pos?.timestamp||Date.now());
        if(!base){
          resolve({granted:true,reason:'',ping:null});
          return;
        }
        if(isCoarseLocation(base,maxAccuracyM)){
          resolve({granted:true,reason:'coarse_location',ping:base});
          return;
        }
        const snapped=await snapPointToRoad(base.lat,base.lon,75);
        const ping={
          ...base,
          rawLat:base.lat,
          rawLon:base.lon,
          lat:snapped.snapped?snapped.lat:base.lat,
          lon:snapped.snapped?snapped.lon:base.lon,
          snapped:snapped.snapped,
          roadName:snapped.roadName||'',
          snapDistM:snapped.snapDistM??null
        };
        resolve({granted:true,reason:'',ping});
      },
      err=>{
        resolve({granted:false,reason:mapGeoError(err),ping:null});
      },
      {enableHighAccuracy:true,maximumAge:5000,timeout}
    );
  });
}

export function createGpsTracker({
  driverId='DEMO-D-001',
  minIntervalMs=GPS_INTERVAL_MS,
  maxAccuracyM=MAX_VALID_GPS_ACCURACY_M,
  geolocation=globalThis.navigator?.geolocation,
  isOnline=()=>globalThis.navigator?.onLine??true,
  snapToRoad=true,
  onFix,
  onError,
  onQueueChange,
  sendPing
}={}){
  let watchId=null;
  let heartbeatTimer=null;
  let lastSentAt=0;
  let lastValidPing=null;
  let flushing=false;

  async function syncQueue(){
    if(flushing||!isOnline()||typeof sendPing!=='function')return;
    flushing=true;
    try{
      const remaining=await flushQueue(driverId,sendPing);
      onQueueChange?.(remaining);
    }catch{
      // Keep buffered pings in localStorage for the next reconnect.
    }finally{
      flushing=false;
    }
  }

  function handleOnline(){
    syncQueue();
  }

  async function handlePosition(pos){
    const now=Date.now();
    if(lastSentAt&&now-lastSentAt<minIntervalMs)return;
    const base=normalizePosition(pos?.coords,pos?.timestamp||now);
    if(!base)return;
    lastSentAt=now;

    if(isCoarseLocation(base,maxAccuracyM)){
      onError?.('coarse_location',base);
      return;
    }

    let ping=base;
    if(snapToRoad){
      const snapped=await snapPointToRoad(base.lat,base.lon,75);
      ping={
        ...base,
        rawLat:base.lat,
        rawLon:base.lon,
        lat:snapped.snapped?snapped.lat:base.lat,
        lon:snapped.snapped?snapped.lon:base.lon,
        snapped:snapped.snapped,
        roadName:snapped.roadName||'',
        snapDistM:snapped.snapDistM??null
      };
    }

    lastValidPing=ping;

    if(!isOnline()){
      try{enqueue(driverId,ping)}catch{}
      onQueueChange?.(readQueue(driverId).length);
    }else if(typeof sendPing==='function'){
      Promise.resolve(sendPing(ping)).catch(()=>{
        try{enqueue(driverId,ping)}catch{}
        onQueueChange?.(readQueue(driverId).length);
      });
    }
    onFix?.(ping);
  }

  function handleError(err){
    onError?.(mapGeoError(err),err);
  }

  function start(){
    if(watchId!==null)return true;
    if(globalThis.isSecureContext===false){
      onError?.('insecure_context');
      return false;
    }
    if(!geolocation||typeof geolocation.watchPosition!=='function'){
      onError?.('unsupported');
      return false;
    }
    lastSentAt=0;
    lastValidPing=null;
    onQueueChange?.(readQueue(driverId).length);
    globalThis.addEventListener?.('online',handleOnline);
    watchId=geolocation.watchPosition(handlePosition,handleError,{
      enableHighAccuracy:true,
      maximumAge:Math.min(5000,minIntervalMs),
      timeout:15000
    });
    if(minIntervalMs>0){
      heartbeatTimer=setInterval(()=>{
        if(watchId===null||!lastValidPing)return;
        const now=Date.now();
        if(now-lastValidPing.recordedAt>=minIntervalMs){
          lastValidPing={...lastValidPing,recordedAt:now,speedKmh:0};
          onFix?.(lastValidPing);
        }
      },minIntervalMs);
    }
    return true;
  }

  function stop(){
    if(watchId!==null&&geolocation?.clearWatch){
      geolocation.clearWatch(watchId);
    }
    watchId=null;
    if(heartbeatTimer!==null){
      clearInterval(heartbeatTimer);
      heartbeatTimer=null;
    }
    globalThis.removeEventListener?.('online',handleOnline);
  }

  return {
    start,
    stop,
    isActive:()=>watchId!==null,
    getQueuedCount:()=>readQueue(driverId).length,
    flush:syncQueue
  };
}
