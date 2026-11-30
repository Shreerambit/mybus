import {loadBagalkoteGeoJson} from './osm-layer.js';
import {dist} from './demo.js';

const DRIVABLE=new Set([
  'motorway','trunk','primary','secondary','tertiary',
  'unclassified','residential','living_street',
  'motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'
]);

const CELL=0.01;
let indexPromise=null;

function cellKey(lat,lon){
  return `${Math.floor(lat/CELL)}:${Math.floor(lon/CELL)}`;
}

function projectToSegment(lat,lon,aLat,aLon,bLat,bLon){
  const cosLat=Math.cos(((aLat+bLat)/2)*Math.PI/180);
  const ax=aLon*cosLat,ay=aLat;
  const bx=bLon*cosLat,by=bLat;
  const px=lon*cosLat,py=lat;
  const dx=bx-ax,dy=by-ay;
  const len2=dx*dx+dy*dy;
  const t=len2>0?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/len2)):0;
  const projLat=aLat+(bLat-aLat)*t;
  const projLon=aLon+(bLon-aLon)*t;
  return {lat:projLat,lon:projLon,d:dist({lat,lon},{lat:projLat,lon:projLon})};
}

export function buildRoadIndex(fc){
  const grid=new Map();
  const segments=[];
  for(const f of fc?.features||[]){
    const p=f?.properties||{};
    if(p.kind!=='road'||!DRIVABLE.has(p.h))continue;
    const coords=f.geometry?.coordinates;
    if(!Array.isArray(coords)||coords.length<2)continue;
    const roadName=p.name||p.name_kn||p.ref||p.h;
    for(let i=0;i<coords.length-1;i++){
      const aLon=coords[i][0],aLat=coords[i][1];
      const bLon=coords[i+1][0],bLat=coords[i+1][1];
      const seg={aLat,aLon,bLat,bLon,roadName,roadNameKn:p.name_kn||'',ref:p.ref||'',h:p.h};
      segments.push(seg);
      const minLat=Math.floor(Math.min(aLat,bLat)/CELL);
      const maxLat=Math.floor(Math.max(aLat,bLat)/CELL);
      const minLon=Math.floor(Math.min(aLon,bLon)/CELL);
      const maxLon=Math.floor(Math.max(aLon,bLon)/CELL);
      for(let la=minLat;la<=maxLat;la++){
        for(let lo=minLon;lo<=maxLon;lo++){
          const k=`${la}:${lo}`;
          if(!grid.has(k))grid.set(k,[]);
          grid.get(k).push(seg);
        }
      }
    }
  }
  return {grid,segments};
}

export async function getRoadIndex(){
  if(!indexPromise){
    indexPromise=loadBagalkoteGeoJson().then(fc=>buildRoadIndex(fc)).catch(err=>{
      indexPromise=null;
      throw err;
    });
  }
  return indexPromise;
}

export function snapWithIndex(index,lat,lon,maxDistM=75){
  if(!index?.grid)return {lat,lon,snapped:false,snapDistM:null,roadName:''};
  const baseLa=Math.floor(lat/CELL),baseLo=Math.floor(lon/CELL);
  let best=null;
  for(let dla=-1;dla<=1;dla++){
    for(let dlo=-1;dlo<=1;dlo++){
      const list=index.grid.get(`${baseLa+dla}:${baseLo+dlo}`);
      if(!list)continue;
      for(const seg of list){
        const proj=projectToSegment(lat,lon,seg.aLat,seg.aLon,seg.bLat,seg.bLon);
        if(!best||proj.d<best.d){
          best={...proj,roadName:seg.roadName,roadNameKn:seg.roadNameKn,ref:seg.ref,h:seg.h};
        }
      }
    }
  }
  if(!best||best.d>maxDistM){
    return {lat,lon,snapped:false,snapDistM:best?Math.round(best.d):null,roadName:''};
  }
  return {
    lat:Math.round(best.lat*1e6)/1e6,
    lon:Math.round(best.lon*1e6)/1e6,
    snapped:true,
    snapDistM:Math.round(best.d),
    roadName:best.roadName,
    roadNameKn:best.roadNameKn,
    ref:best.ref,
    highway:best.h
  };
}

export async function snapPointToRoad(lat,lon,maxDistM=75){
  try{
    const idx=await getRoadIndex();
    return snapWithIndex(idx,lat,lon,maxDistM);
  }catch{
    return {lat,lon,snapped:false,snapDistM:null,roadName:''};
  }
}
