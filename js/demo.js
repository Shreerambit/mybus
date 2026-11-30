// Fictional services; Karnataka statewide stop positions are approximate, while Bagalkote route geometry comes from OpenStreetMap.
// No passenger information, student names, addresses, or child data exists in this dataset.
const stop=(id,en,kn,lat,lon)=>({id,en,kn,lat,lon,landmark_en:en+' bus stop',landmark_kn:kn+' ಬಸ್ ನಿಲ್ದಾಣ'});

let bagalkoteRoutes=[];
try{
  if(typeof process!=='undefined'&&process.versions?.node){
    const {readFileSync}=await import('node:fs');
    bagalkoteRoutes=JSON.parse(readFileSync(new URL('../data/bagalkote-routes.json',import.meta.url),'utf8'));
  }else{
    const res=await fetch(new URL('../data/bagalkote-routes.json',import.meta.url));
    if(res.ok)bagalkoteRoutes=await res.json();
  }
}catch{}

export const routes=[
  {id:'r1',number:'MYS-101',en:'Bengaluru – Mysuru',kn:'ಬೆಂಗಳೂರು – ಮೈಸೂರು',type:'express',service:'public',stops:[stop('majestic','Kempegowda Bus Station','ಕೆಂಪೇಗೌಡ ಬಸ್ ನಿಲ್ದಾಣ',12.9784,77.5728),stop('satellite','Mysuru Road Satellite Bus Station','ಮೈಸೂರು ರಸ್ತೆ ಉಪಗ್ರಹ ಬಸ್ ನಿಲ್ದಾಣ',12.9532,77.5355),stop('kengeri','Kengeri','ಕೆಂಗೇರಿ',12.9141,77.4831),stop('bidadi','Bidadi','ಬಿಡದಿ',12.8009,77.3862),stop('ramanagara','Ramanagara','ರಾಮನಗರ',12.7158,77.2817),stop('channapatna','Channapatna','ಚನ್ನಪಟ್ಟಣ',12.6514,77.2067),stop('maddur','Maddur','ಮದ್ದೂರು',12.5870,77.0430),stop('mandya','Mandya','ಮಂಡ್ಯ',12.5218,76.8951),stop('srirangapatna','Srirangapatna','ಶ್ರೀರಂಗಪಟ್ಟಣ',12.4221,76.6977),stop('columbia','Columbia Asia Junction','ಕೊಲಂಬಿಯಾ ಏಷ್ಯಾ ಜಂಕ್ಷನ್',12.3401,76.6651),stop('mysuru','Mysuru Central Bus Stand','ಮೈಸೂರು ಕೇಂದ್ರ ಬಸ್ ನಿಲ್ದಾಣ',12.3151,76.6537)]},
  {id:'r2',number:'TMK-202',en:'Bengaluru – Tumakuru',kn:'ಬೆಂಗಳೂರು – ತುಮಕೂರು',type:'ordinary',service:'public',stops:[stop('majestic','Kempegowda Bus Station','ಕೆಂಪೇಗೌಡ ಬಸ್ ನಿಲ್ದಾಣ',12.9784,77.5728),stop('malleshwaram','Malleshwaram','ಮಲ್ಲೇಶ್ವರಂ',13.0035,77.5714),stop('yeshwanthpur','Yeshwanthpur','ಯಶವಂತಪುರ',13.0285,77.5409),stop('goraguntepalya','Goraguntepalya','ಗೊರಗುಂಟೆಪಾಳ್ಯ',13.0363,77.5208),stop('peenya','Peenya','ಪೀಣ್ಯ',13.0497,77.5063),stop('dasarahalli','Dasarahalli','ದಾಸರಹಳ್ಳಿ',13.0574,77.4937),stop('nelamangala','Nelamangala','ನೆಲಮಂಗಲ',13.0995,77.3937),stop('dabaspete','Dabaspete','ಡಾಬಸ್‌ಪೇಟೆ',13.2176,77.2334),stop('kyathsandra','Kyathasandra','ಕ್ಯಾತ್ಸಂದ್ರ',13.2995,77.1453),stop('tumakuru','Tumakuru Bus Stand','ತುಮಕೂರು ಬಸ್ ನಿಲ್ದಾಣ',13.3379,77.1173)]},
  {id:'r3',number:'HBL-303',en:'Hubballi – Dharwad',kn:'ಹುಬ್ಬಳ್ಳಿ – ಧಾರವಾಡ',type:'airavat',service:'public',stops:[stop('hubballi','Hubballi Central Bus Stand','ಹುಬ್ಬಳ್ಳಿ ಕೇಂದ್ರ ಬಸ್ ನಿಲ್ದಾಣ',15.3480,75.1374),stop('vidyanagar','Vidyanagar','ವಿದ್ಯಾನಗರ',15.3668,75.1242),stop('unkal','Unkal','ಉಣಕಲ್',15.3914,75.1099),stop('navanagar-hbl','Navanagar','ನವನಗರ',15.4101,75.0925),stop('sutagatti','Sutagatti','ಸುತಗಟ್ಟಿ',15.4225,75.0820),stop('rayapur','Rayapur','ರಾಯಾಪುರ',15.4329,75.0734),stop('sattur','Sattur','ಸತ್ತೂರು',15.4457,75.0628),stop('sdm','SDM College','ಎಸ್‌ಡಿಎಂ ಕಾಲೇಜು',15.4559,75.0527),stop('jubilee','Jubilee Circle','ಜುಬಿಲಿ ವೃತ್ತ',15.4626,75.0233),stop('dharwad','Dharwad Bus Stand','ಧಾರವಾಡ ಬಸ್ ನಿಲ್ದಾಣ',15.4589,75.0080)]},
  ...bagalkoteRoutes
];

const now=Date.now();
export const seed=[
  {id:'b1',registration:'KA-01-F-1234',route:'r1',direction:'outbound',offset:0,speed:32,status:'on_time'},
  {id:'b2',registration:'KA-01-F-2345',route:'r1',direction:'outbound',offset:.27,speed:30,status:'delayed',reason:'traffic'},
  {id:'b3',registration:'KA-01-F-3456',route:'r1',direction:'inbound',offset:.35,speed:28,status:'on_time'},
  {id:'b4',registration:'KA-06-F-4567',route:'r2',direction:'outbound',offset:0,speed:26,status:'on_time'},
  {id:'b5',registration:'KA-06-F-5678',route:'r2',direction:'outbound',offset:.38,speed:25,status:'breakdown',reason:'other'},
  {id:'b6',registration:'KA-06-F-6789',route:'r2',direction:'outbound',offset:.63,speed:28,status:'on_time',stale:true},
  {id:'b7',registration:'KA-25-F-7890',route:'r3',direction:'outbound',offset:0,speed:25,status:'on_time'},
  {id:'b8',registration:'KA-25-F-8901',route:'r3',direction:'inbound',offset:.30,speed:24,status:'on_time'},
  {id:'b9',registration:'KA-25-F-9012',route:'r3',direction:'outbound',offset:.65,speed:22,status:'delayed',reason:'rain'},
  {id:'b10',registration:'KA-29-F-1011',route:'r4',direction:'outbound',offset:.12,speed:32,status:'on_time'},
  {id:'b11',registration:'KA-29-F-1022',route:'r4',direction:'inbound',offset:.28,speed:30,status:'on_time'},
  {id:'b12',registration:'KA-29-F-2022',route:'r5',direction:'outbound',offset:.35,speed:28,status:'on_time'},
  {id:'b13',registration:'KA-29-F-3033',route:'r6',direction:'outbound',offset:.45,speed:30,status:'delayed',reason:'traffic'}
];

const KEY='mybus-demo-state-v2';
try{if(!localStorage.getItem(KEY))localStorage.setItem(KEY,JSON.stringify({started:Date.now(),driver:{running:false,status:'on_time'},alerts:[]}))}catch{}
export function getState(){try{return JSON.parse(localStorage.getItem(KEY))||{started:now,driver:{running:false,status:'on_time'},alerts:[]}}catch{return {started:now,driver:{running:false,status:'on_time'},alerts:[]}}}
export function updateState(fn){const s=getState();fn(s);localStorage.setItem(KEY,JSON.stringify(s));window.dispatchEvent(new Event('mybus-update'));return s}
export function resetDemo(){localStorage.removeItem(KEY);localStorage.setItem(KEY,JSON.stringify({started:Date.now(),driver:{running:false,status:'on_time'},alerts:[]}));window.dispatchEvent(new Event('mybus-update'))}

export function dist(a,b){const r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lon-a.lon)*r,h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(h)))}
export function nearestStopIndex(stops,lat,lon){if(!Array.isArray(stops)||!stops.length)return 0;let bestIdx=0,bestDist=Infinity;const pt={lat,lon};for(let i=0;i<stops.length;i++){const d=dist(pt,stops[i]);if(d<bestDist){bestDist=d;bestIdx=i}}return bestIdx}

export function segmentPoints(route,i){
  const seg=route?.segments?.[i];
  if(Array.isArray(seg)&&seg.length>=2)return seg;
  const a=route.stops[i],b=route.stops[i+1];
  return [[a.lat,a.lon],[b.lat,b.lon]];
}

export function segmentDistance(route,i){
  const pts=segmentPoints(route,i);
  let total=0;
  for(let k=1;k<pts.length;k++)total+=dist({lat:pts[k-1][0],lon:pts[k-1][1]},{lat:pts[k][0],lon:pts[k][1]});
  return total;
}

export function routePolyline(route){
  if(!route?.stops?.length)return [];
  const out=[];
  for(let i=0;i<route.stops.length-1;i++){
    for(const pt of segmentPoints(route,i)){
      const prev=out.at(-1);
      if(!prev||prev[0]!==pt[0]||prev[1]!==pt[1])out.push(pt);
    }
  }
  return out;
}

function interpolateOnPoints(pts,travelledM,totalM){
  if(!pts.length)return {lat:0,lon:0,progress:0};
  if(pts.length===1||totalM<=0)return {lat:pts[0][0],lon:pts[0][1],progress:0};
  let acc=0;
  for(let k=1;k<pts.length;k++){
    const a={lat:pts[k-1][0],lon:pts[k-1][1]},b={lat:pts[k][0],lon:pts[k][1]};
    const d=dist(a,b);
    if(acc+d>=travelledM){
      const ratio=d>0?(travelledM-acc)/d:0;
      return {lat:a.lat+(b.lat-a.lat)*ratio,lon:a.lon+(b.lon-a.lon)*ratio,progress:Math.min(1,Math.max(0,travelledM/totalM))};
    }
    acc+=d;
  }
  const last=pts.at(-1);
  return {lat:last[0],lon:last[1],progress:1};
}

function routeLength(route){let sum=0;for(let i=0;i<route.stops.length-1;i++)sum+=segmentDistance(route,i);return sum}

// A 1–3 minute dwell is simulated at each stop along the road polyline. State derives from clock time, so tabs agree.
function position(route,b,elapsed){
  const stops=route.stops;
  const inbound=b.direction==='inbound';
  const seconds=Math.max(0,elapsed/1000);
  const distanceTotal=routeLength(route);
  const startM=b.offset*distanceTotal;
  const firstStop=inbound?stops.length-1:0;
  if(b.offset===0&&seconds<120)return {lat:stops[firstStop].lat,lon:stops[firstStop].lon,index:firstStop,progress:0,dwelling:true};

  let travelled=startM,remaining=Math.max(0,seconds-(b.offset===0?120:0));
  for(let step=0;step<stops.length-1&&remaining>0;step++){
    const segIdx=inbound?stops.length-2-step:step;
    const pts=inbound?[...segmentPoints(route,segIdx)].reverse():segmentPoints(route,segIdx);
    const segLen=segmentDistance(route,segIdx);
    const fromIdx=inbound?segIdx+1:segIdx;
    const nextIdx=inbound?segIdx:segIdx+1;

    if(travelled>=segLen){travelled-=segLen;continue}
    const travelSec=(segLen-travelled)/(b.speed/3.6);
    if(remaining<travelSec){
      travelled+=remaining*b.speed/3.6;
      const pt=interpolateOnPoints(pts,travelled,segLen);
      return {lat:pt.lat,lon:pt.lon,index:fromIdx,progress:pt.progress};
    }
    remaining-=travelSec;
    travelled=0;
    const dwell=60+((step*47+b.id.charCodeAt(1)*13)%121);
    if(remaining<dwell)return {lat:stops[nextIdx].lat,lon:stops[nextIdx].lon,index:nextIdx,progress:0,dwelling:true};
    remaining-=dwell;
  }
  const lastStop=inbound?0:stops.length-1;
  return {lat:stops[lastStop].lat,lon:stops[lastStop].lon,index:lastStop,progress:0,finished:true};
}

export function getBuses(){
  const state=getState();
  const driverRoute=routes.find(r=>r.id===state.driver.route)||routes.find(r=>r.id==='r4')||routes[0];
  const driverDir=state.driver.direction==='inbound'?'inbound':'outbound';
  const gps=state.driver.mode==='gps'&&state.driver.gps&&Number.isFinite(state.driver.gps.lat)&&Number.isFinite(state.driver.gps.lon)&&!(Number.isFinite(state.driver.gps.accuracy)&&state.driver.gps.accuracy>500)?state.driver.gps:null;
  const driverBus=state.driver.running?[gps?{
    id:'driver-demo',
    registration:'KA-29-F-1111',
    route:driverRoute.id,
    direction:driverDir,
    routeData:driverRoute,
    lat:gps.lat,
    lon:gps.lon,
    rawLat:gps.rawLat??gps.lat,
    rawLon:gps.rawLon??gps.lon,
    snappedToRoad:Boolean(gps.snapped),
    roadName:gps.roadName||'',
    snapDistM:gps.snapDistM??null,
    index:nearestStopIndex(driverRoute.stops,gps.lat,gps.lon),
    progress:0,
    speed:gps.speedKmh||0,
    averageSpeedKmh:gps.speedKmh>=5?gps.speedKmh:20,
    accuracy:gps.accuracy??null,
    heading:gps.heading??null,
    trackingMode:'gps',
    status:state.driver.status,
    reason:state.driver.reason,
    recordedAt:gps.recordedAt||Date.now()
  }:{
    id:'driver-demo',
    registration:'KA-29-F-1111',
    route:driverRoute.id,
    direction:driverDir,
    routeData:driverRoute,
    ...position(driverRoute,{id:'b0',offset:0,speed:25,direction:driverDir},Date.now()-state.driver.started),
    speed:25,
    trackingMode:state.driver.mode==='gps'?'gps_pending':'sim',
    status:state.driver.status,
    reason:state.driver.reason,
    recordedAt:Date.now()
  }]:[];

  return seed.map(b=>{
    const route=routes.find(r=>r.id===b.route);
    const elapsed=Math.max(0,Date.now()-state.started);
    let simElapsed=elapsed;
    if(b.stale)simElapsed=Math.max(0,elapsed-180000);
    if(b.status==='breakdown')simElapsed=0;
    const p=position(route,b,simElapsed);
    return {...b,...p,routeData:route,recordedAt:b.stale?Date.now()-180000:Date.now(),status:b.status};
  }).concat(driverBus);
}

export function locText(item,lang){return lang==='kn'?item.kn:item.en}
