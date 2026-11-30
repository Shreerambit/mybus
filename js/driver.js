import {initI18n,t,lang} from './i18n.js';
import {mount,icon,label,escape,statusBadge} from './ui.js';
import {routes,getState,updateState} from './demo.js';
import {busStatus} from './status.js';
import {createGpsTracker,requestLocationAccess} from './gps-tracker.js';

await initI18n();
const main=mount('driver');
main.innerHTML=`<div class="wrap page"><div class="page-head"><div><div class="eyebrow">${t('driver')}</div><h1>${t('driver_title')}</h1><p>${t('driver_desc')}</p></div></div><div class="form-layout"><section class="panel form-panel" id="driver-panel"></section><aside class="side-note"><span class="route-icon">${icon('shield',20)}</span><h3>${t('privacy')}</h3><p>${t('location_public')}</p><p style="margin-top:12px">${t('live_info')}</p></aside></div></div>`;

let signed=sessionStorage.getItem('mybus-demo-driver')==='yes';
let wake=null;
let gpsError='';
let permissionState='unknown';
let initialFix=null;
let queuedCount=0;
let tracker=null;

function stopGpsAndWake(){
  tracker?.stop();
  tracker=null;
  wake?.release?.().catch(()=>{});
  wake=null;
}

function formatTime(ts){
  if(!ts)return '—';
  return new Intl.DateTimeFormat(undefined,{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(ts);
}

async function refreshPermissionState(){
  if(globalThis.isSecureContext===false){permissionState='insecure_context';return}
  if(!navigator.geolocation){permissionState='unsupported';return}
  try{
    if(navigator.permissions?.query){
      const res=await navigator.permissions.query({name:'geolocation'});
      permissionState=res.state;
      res.onchange=()=>{permissionState=res.state;updatePermissionDom()};
    }
  }catch{}
}

function askAccessOnLogin(){
  permissionState='requesting';
  gpsError='';
  updatePermissionDom();
  return requestLocationAccess().then(res=>{
    if(res.granted){
      if(res.reason==='coarse_location'){
        // IP-based location — do NOT use as a valid fix; warn and wait
        permissionState='coarse';
        gpsError='coarse_location';
        initialFix=null; // never place bus at IP location
      } else {
        permissionState='granted';
        gpsError='';
        if(res.ping){
          initialFix=res.ping;
          updateState(s=>{
            if(s.driver.running&&s.driver.mode==='gps')s.driver.gps=res.ping;
          });
        }
      }
    }else{
      permissionState=res.reason==='permission_denied'?'denied':res.reason;
      gpsError=res.reason;
    }
    updatePermissionDom();
    updateTelemetryDom();
    return res;
  });
}

function updatePermissionDom(){
  const el=document.querySelector('#perm-box');
  if(!el)return;
  const g=getState().driver.gps||initialFix;
  let badgeClass='not_started',badgeText=t('perm_prompt');
  if(permissionState==='granted'){badgeClass='on_time';badgeText=t('perm_granted')}
  else if(permissionState==='requesting'){badgeClass='not_started';badgeText=t('perm_requesting')}
  else if(permissionState==='coarse'){badgeClass='delayed';badgeText=t('gps_coarse_badge')}
  else if(permissionState==='denied'||permissionState==='insecure_context'||permissionState==='unsupported'){badgeClass='breakdown';badgeText=t('perm_denied')}
  else if(gpsError){badgeClass='delayed';badgeText=t(`gps_err_${gpsError}`)||t('perm_denied')}

  const extra=permissionState==='granted'&&g
    ?`<p class="message">${t('gps_coords')}: ${g.lat.toFixed(5)}, ${g.lon.toFixed(5)}${g.accuracy!=null?` (±${g.accuracy} m)`:''}${g.snapped&&g.roadName?` · ${t('gps_on_road')}: ${escape(g.roadName)}`:''}</p>`
    :(permissionState==='coarse'
      ?`<div class="coarse-warning"><strong>⚠ ${t('gps_coarse_location')}</strong><p>${t('gps_coarse_wait')}</p></div>`
      :(gpsError?`<p class="message">${escape(t(`gps_err_${gpsError}`)||t('gps_err_unknown'))}</p>`:''));

  const showRetry=permissionState!=='granted';
  const retryLabel=permissionState==='coarse'?t('gps_coarse_btn'):t('perm_allow_btn');
  el.innerHTML=`<div class="inline-title"><strong>${t('perm_title')}</strong><span class="status ${badgeClass}">${escape(badgeText)}</span></div>${extra}${showRetry?`<button class="secondary full" id="retry-perm" type="button" style="margin-top:10px;min-height:44px">${icon('location',16)} ${retryLabel}</button>`:''}`;
  el.querySelector('#retry-perm')?.addEventListener('click',()=>{askAccessOnLogin()});
}

function updateTelemetryDom(){
  const box=document.querySelector('#gps-telemetry');
  if(!box)return;
  const d=getState().driver;
  if(!d.running||d.mode!=='gps'){box.innerHTML='';return}
  const g=d.gps;
  const isCoarse=gpsError==='coarse_location';
  const lowAcc=!isCoarse&&g?.accuracy!=null&&g.accuracy>50;
  const offline=navigator.onLine===false;
  let stateLabel=t('gps_waiting');
  if(isCoarse)stateLabel=t('gps_coarse_badge');
  else if(gpsError)stateLabel=t(`gps_err_${gpsError}`)||t('gps_err_unknown');
  else if(offline)stateLabel=t('gps_offline_queued');
  else if(g)stateLabel=t('gps_active');

  const roadInfo=g?.snapped&&g.roadName
    ?`${escape(g.roadName)} (${t('gps_snapped')})`
    :(g?t('gps_raw_mode'):'—');

  box.innerHTML=`<div class="gps-box">
    <div class="inline-title"><strong>${t('gps_telemetry')}</strong><span class="status ${isCoarse?'delayed':gpsError?'delayed':offline?'stale':g?'on_time':'not_started'}">${escape(stateLabel)}</span></div>
    ${isCoarse?`<div class="coarse-warning"><strong>⚠ ${t('gps_coarse_location')}</strong><p>${t('gps_coarse_wait')}</p><p style="font-size:0.8em;opacity:0.7">Bus will NOT appear on map until real GPS fix arrives.</p></div>`:`<div class="gps-grid">
      <div><small>${t('gps_coords')}</small><strong>${g?`${g.lat.toFixed(5)}, ${g.lon.toFixed(5)}`:'—'}</strong></div>
      <div><small>${t('gps_accuracy')}</small><strong>${g?.accuracy!=null?`±${g.accuracy} m`:'—'}</strong></div>
      <div><small>${t('gps_speed')}</small><strong>${g?`${g.speedKmh} km/h`:'—'}</strong></div>
      <div><small>${t('gps_updated')}</small><strong>${formatTime(g?.recordedAt)}</strong></div>
      <div style="grid-column:1/-1"><small>${t('gps_on_road')}</small><strong>${roadInfo}</strong></div>
    </div>`}
    ${lowAcc?`<p class="message">${t('gps_low_accuracy')}</p>`:''}
    ${queuedCount>0?`<p class="message">${t('gps_queued_count').replace('{n}',queuedCount)}</p>`:''}
    ${gpsError&&!isCoarse?`<p class="message">${escape(t(`gps_err_${gpsError}`)||t('gps_err_unknown'))}</p>`:''}
  </div>`;
}

function ensureGpsRunning(){
  const d=getState().driver;
  if(!signed||!d.running||d.mode!=='gps'){
    stopGpsAndWake();
    return;
  }
  if(tracker?.isActive())return;
  gpsError='';
  tracker=createGpsTracker({
    driverId:'DEMO-D-001',
    onFix:ping=>{
      gpsError='';
      permissionState='granted';
      initialFix=ping; // update with the real fix
      updateState(s=>{
        if(!s.driver.running)return;
        s.driver.gps=ping;
      });
      updatePermissionDom();
      updateTelemetryDom();
    },
    onError:reason=>{
      gpsError=reason;
      if(reason==='permission_denied')permissionState='denied';
      else if(reason==='coarse_location')permissionState='coarse';
      updatePermissionDom();
      updateTelemetryDom();
    },
    onQueueChange:count=>{
      queuedCount=count;
      updateTelemetryDom();
    }
  });
  tracker.start();
  queuedCount=tracker.getQueuedCount();
  updateTelemetryDom();
}

function directionLabel(route,dir){
  if(!route)return '';
  const stops=route.stops;
  const from=lang==='kn'?stops[0].kn:stops[0].en;
  const to=lang==='kn'?stops.at(-1).kn:stops.at(-1).en;
  return dir==='inbound'?`${to} → ${from}`:`${from} → ${to}`;
}

async function render(){
  const panel=document.querySelector('#driver-panel');
  if(!signed){
    stopGpsAndWake();
    panel.innerHTML=`<h2>${t('driver')}</h2><div class="notice">${t('account_demo')}</div><p class="message">${t('perm_login_note')}</p><form id="login"><div class="form-group"><label for="driver-id">${t('driver_id')}</label><input id="driver-id" autocomplete="off" required></div><div class="form-group"><label for="pin">${t('pin')}</label><input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" required></div><button class="primary full" style="min-height:56px">${t('sign_in')}</button></form><p>${t('demo_credentials')}</p><p class="message" id="message" aria-live="polite"></p>`;
    panel.querySelector('#login').onsubmit=e=>{
      e.preventDefault();
      const lock=JSON.parse(localStorage.getItem('mybus-demo-lock')||'{"count":0,"until":0}');
      if(lock.until>Date.now()){panel.querySelector('#message').textContent=t('locked');return}
      if(panel.querySelector('#driver-id').value.trim().toUpperCase()==='DEMO-D-001'&&panel.querySelector('#pin').value==='1234'){
        localStorage.removeItem('mybus-demo-lock');
        sessionStorage.setItem('mybus-demo-driver','yes');
        signed=true;
        // Trigger browser location permission prompt inside the login user gesture.
        askAccessOnLogin();
        render();
      }else{
        lock.count=lock.until?1:lock.count+1;
        if(lock.count>=5){lock.until=Date.now()+600000;lock.count=0}
        localStorage.setItem('mybus-demo-lock',JSON.stringify(lock));
        panel.querySelector('#message').textContent=lock.until>Date.now()?t('locked'):t('invalid_login');
      }
    };
    return;
  }

  await refreshPermissionState();
  const state=getState(),d=state.driver;
  const publicRoutes=routes.filter(r=>r.service==='public');
  const activeRoute=publicRoutes.find(r=>r.id===d.route)||publicRoutes.find(r=>r.id==='r4')||publicRoutes[0];
  const activeDir=d.direction==='inbound'?'inbound':'outbound';
  const currentStatus=d.running?busStatus({status:d.status,recordedAt:d.mode==='gps'&&d.gps?.recordedAt?d.gps.recordedAt:Date.now()}):'not_started';

  panel.innerHTML=`<div class="inline-title"><div><h2>${t('demo_driver')}</h2><p>${t('assigned_bus')} · KA-29-F-1111</p></div>${statusBadge(currentStatus)}</div><div class="notice">${t('demo_profile')}</div><div class="gps-box" id="perm-box"></div><div class="row"><div><strong>${t('today_trip')}</strong><p>${escape(activeRoute.number)} · ${escape(directionLabel(activeRoute,activeDir))}</p></div><strong>›</strong></div>${d.running?`<div class="notice">${t('keep_open')}<br><strong>${d.mode==='gps'?t('gps_sharing'):t('sharing')}</strong></div><div id="gps-telemetry"></div><h2>${t('status_buttons')}</h2><div class="form-group"><label for="reason">${t('choose_reason')}</label><select id="reason">${['traffic','waiting','roadwork','rain','other'].map(x=>`<option value="${x}" ${d.reason===x?'selected':''}>${t(x)}</option>`).join('')}</select></div><div class="driver-buttons"><button class="secondary" id="delay">${t('set_delay')}</button><button class="secondary" id="clear">${t('clear')}</button><button class="danger" id="breakdown">${t('set_breakdown')}</button><button class="secondary" id="cancel">${t('cancel_trip')}</button><a class="danger" id="emergency" href="tel:112">${t('emergency_call')}</a><button class="secondary" id="end">${t('end_trip')}</button></div><p>${t('emergency_note')}</p>`:`<div class="form-group"><label for="trip-route">${t('route')}</label><select id="trip-route">${publicRoutes.map(r=>`<option value="${r.id}" ${activeRoute.id===r.id?'selected':''}>${escape(r.number)} · ${label(r)}</option>`).join('')}</select></div><div class="form-group"><label for="trip-direction">${t('direction')}</label><select id="trip-direction"><option value="outbound" ${activeDir==='outbound'?'selected':''}>${t('dir_outbound')}</option><option value="inbound" ${activeDir==='inbound'?'selected':''}>${t('dir_inbound')}</option></select></div><div class="form-group"><label for="tracking-mode">${t('gps_mode_label')}</label><select id="tracking-mode"><option value="gps" ${(d.mode||'gps')==='gps'?'selected':''}>${t('gps_mode_phone')}</option><option value="sim" ${d.mode==='sim'?'selected':''}>${t('gps_mode_sim')}</option></select></div><button class="primary full" id="start" style="min-height:56px;margin-top:8px">${t('start_trip')}</button>`}<button class="secondary full" id="signout" style="margin-top:12px;min-height:56px">${t('sign_out')}</button><p class="message" id="message" aria-live="polite"></p>`;

  updatePermissionDom();

  panel.querySelector('#signout').onclick=()=>{
    stopGpsAndWake();
    sessionStorage.removeItem('mybus-demo-driver');
    signed=false;
    render();
  };

  if(!d.running){
    stopGpsAndWake();
    panel.querySelector('#start').onclick=async()=>{
      const chosenRoute=panel.querySelector('#trip-route').value;
      const chosenDir=panel.querySelector('#trip-direction').value;
      const chosenMode=panel.querySelector('#tracking-mode').value;
      // Block GPS mode start if we only have a coarse IP fix
      if(chosenMode==='gps'&&permissionState==='coarse'){
        const msgEl=panel.querySelector('#message');
        if(msgEl)msgEl.textContent=t('gps_coarse_wait')+' '+t('gps_coarse_btn');
        updatePermissionDom();
        return;
      }
      gpsError='';
      // Only pass initial GPS fix if it is a real precise fix (not coarse)
      const safeInitialFix=initialFix&&!(initialFix.accuracy>500)?initialFix:null;
      updateState(s=>{
        s.driver={running:true,status:'on_time',started:Date.now(),route:chosenRoute,direction:chosenDir,mode:chosenMode,gps:chosenMode==='gps'?safeInitialFix:null};
      });
      try{if(navigator.wakeLock)wake=await navigator.wakeLock.request('screen')}catch{}
      render();
    };
    return;
  }

  ensureGpsRunning();
  updateTelemetryDom();

  panel.querySelector('#delay').onclick=()=>{
    const reason=panel.querySelector('#reason').value;
    updateState(s=>{s.driver.status='delayed';s.driver.reason=reason});
    render();
  };
  panel.querySelector('#clear').onclick=()=>{
    updateState(s=>{s.driver.status='on_time';s.driver.reason=null});
    render();
  };
  panel.querySelector('#breakdown').onclick=()=>{
    if(!confirm(t('breakdown_confirm')))return;
    updateState(s=>{s.driver.status='breakdown';s.alerts.unshift({id:crypto.randomUUID(),type:'breakdown',at:Date.now(),ack:false})});
    render();
  };
  panel.querySelector('#cancel').onclick=()=>{
    if(!confirm(t('cancel_confirm')))return;
    updateState(s=>{s.driver.status='cancelled'});
    render();
  };
  panel.querySelector('#emergency').onclick=()=>{
    updateState(s=>{s.driver.status='emergency';s.alerts.unshift({id:crypto.randomUUID(),type:'emergency',at:Date.now(),ack:false})});
  };
  panel.querySelector('#end').onclick=()=>{
    if(!confirm(t('end_confirm')))return;
    stopGpsAndWake();
    updateState(s=>{s.driver.running=false;s.driver.gps=null});
    render();
    panel.querySelector('#message').textContent=t('end_summary');
  };
}

render();
window.addEventListener('storage',()=>{if(signed)render()});
window.addEventListener('online',updateTelemetryDom);
window.addEventListener('offline',updateTelemetryDom);
