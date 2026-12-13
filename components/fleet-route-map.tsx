'use client';
import {useEffect,useRef,useState} from 'react';
import type {BusItem} from '@/lib/buses';
import {directionLabel,formatDeparture,hasTerminal} from '@/lib/buses';

const CAMPUS:[number,number]=[32.64154,74.16544];
const COLORS=['#007d75','#7350ba','#d56b28','#2664b1','#c54876','#5b8a2d','#bd7240','#375b86'];
function sleep(ms:number,signal:AbortSignal) {
  return new Promise<void>((resolve,reject)=>{
    if(signal.aborted){reject(new DOMException('Aborted','AbortError'));return;}
    const abort=()=>{window.clearTimeout(timer);reject(new DOMException('Aborted','AbortError'));};
    const timer=window.setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms);
    signal.addEventListener('abort',abort,{once:true});
  });
}
function bearing(a:[number,number],b:[number,number]) {
  const rad=Math.PI/180,lat1=a[0]*rad,lat2=b[0]*rad,dlon=(b[1]-a[1])*rad;
  return (Math.atan2(Math.sin(dlon)*Math.cos(lat2),Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dlon))/rad+360)%360;
}
function popup(bus:BusItem,detail:string) {
  const el=document.createElement('div');el.className='fleet-map-popup';
  const title=document.createElement('strong');title.textContent=bus.number;
  const line=document.createElement('div');line.textContent=`${directionLabel(bus.direction)} · ${formatDeparture(bus.departure)}`;
  const extra=document.createElement('div');extra.textContent=detail;
  el.appendChild(title);el.appendChild(line);el.appendChild(extra);return el;
}
async function routePermission(signal:AbortSignal) {
  for(let attempt=0;attempt<4;attempt++) {
    const permit=await fetch('/api/route-permit',{method:'POST',signal});
    if(permit.ok)return;
    if(permit.status===429&&attempt<3){await sleep(2200,signal);continue;}
    throw new Error('The route service is busy.');
  }
}
export default function FleetRouteMap({routeBuses,buses}:{routeBuses:BusItem[];buses:BusItem[]}) {
  const container=useRef<HTMLDivElement|null>(null),map=useRef<any>(null),leaflet=useRef<any>(null),routeLayer=useRef<any>(null),gpsLayer=useRef<any>(null);
  const [ready,setReady]=useState(false),[status,setStatus]=useState('Preparing the route map…');
  const routesKey=JSON.stringify(routeBuses.map(b=>[b.id,b.number,b.route,b.direction,b.departure,b.terminal,b.terminal_latitude,b.terminal_longitude]));
  const gpsKey=JSON.stringify(buses.map(b=>[b.id,b.number,b.route,b.latitude,b.longitude,b.location_updated_at]));

  useEffect(()=>{
    let cancelled=false;
    (async()=>{try{
      const module=await import('leaflet');const L:any=module.default||module;
      if(cancelled||!container.current)return;
      leaflet.current=L;const instance=L.map(container.current,{zoomControl:true}).setView(CAMPUS,13);map.current=instance;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(instance);
      routeLayer.current=L.layerGroup().addTo(instance);gpsLayer.current=L.layerGroup().addTo(instance);setReady(true);
    }catch{if(!cancelled)setStatus('The route map could not start. Check your connection or browser.');}})();
    return()=>{cancelled=true;map.current?.remove();map.current=null;routeLayer.current=null;gpsLayer.current=null;};
  },[]);

  useEffect(()=>{
    if(!ready||!leaflet.current||!gpsLayer.current)return;
    const L=leaflet.current,layer=gpsLayer.current;layer.clearLayers();
    for(const bus of buses){
      if(typeof bus.latitude!=='number'||typeof bus.longitude!=='number'||!Number.isFinite(bus.latitude)||!Number.isFinite(bus.longitude))continue;
      const fresh=!!bus.location_updated_at&&Date.now()-Date.parse(bus.location_updated_at)<120000;
      const icon=L.divIcon({className:'',html:`<div class="fleet-gps-marker${fresh?'':' stale'}">GPS</div>`,iconSize:[34,24],iconAnchor:[17,12]});
      L.marker([bus.latitude,bus.longitude],{icon}).bindPopup(popup(bus,fresh?'Recently shared GPS position':'Last known GPS position')).addTo(layer);
    }
  },[gpsKey,ready]);

  useEffect(()=>{
    if(!ready||!map.current||!routeLayer.current||!leaflet.current)return;
    const controller=new AbortController(),signal=controller.signal,L=leaflet.current,layer=routeLayer.current,instance=map.current;
    layer.clearLayers();
    const valid=routeBuses.filter(b=>(b.direction==='up'||b.direction==='down')&&hasTerminal(b));
    const missing=routeBuses.length-valid.length;
    if(!valid.length){setStatus(routeBuses.length?'No route to draw yet. A coordinator must choose UP/DOWN and a map point for this assignment.':'No buses match this selection.');return()=>controller.abort();}
    setStatus(`Finding road directions for ${valid.length} ${valid.length===1?'bus':'buses'}…`);
    (async()=>{
      let drawn=0,failed=0;const bounds=L.latLngBounds([]);
      for(let i=0;i<valid.length;i++) {
        const bus=valid[i];
        try {
          if(i)await sleep(1300,signal);
          await routePermission(signal);
          const terminal:[number,number]=[bus.terminal_latitude!,bus.terminal_longitude!];
          const from=bus.direction==='up'?terminal:CAMPUS,to=bus.direction==='up'?CAMPUS:terminal;
          const coords=`${from[1]},${from[0]};${to[1]},${to[0]}`;
          const response=await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`,{signal});
          const result:any=await response.json();
          if(!response.ok||result.code!=='Ok'||!result.routes?.[0]?.geometry?.coordinates?.length)throw new Error('No road route found.');
          const points:[number,number][]=result.routes[0].geometry.coordinates.map((c:number[])=>[c[1],c[0]]);
          const color=COLORS[i%COLORS.length];
          L.polyline(points,{color:'#ffffff',weight:8,opacity:.9}).addTo(layer);
          L.polyline(points,{color,weight:5,opacity:.95}).bindPopup(popup(bus,`Estimated road route · ${bus.terminal}`)).addTo(layer);
          const index=Math.max(0,Math.min(points.length-2,Math.floor(points.length*.28)));
          const angle=points.length>1?bearing(points[index],points[index+1]):0;
          const icon=L.divIcon({className:'',html:`<div class="planned-bus-marker" style="--route-color:${color}"><span>🚌</span><b style="transform:rotate(${angle}deg)">↑</b></div>`,iconSize:[42,42],iconAnchor:[21,21]});
          L.marker(points[index],{icon,keyboard:true,title:`${bus.number}: planned direction`}).bindPopup(popup(bus,'Planned direction marker; not a live GPS position.')).addTo(layer);
          L.circleMarker(from,{radius:5,color:'#fff',weight:2,fillColor:color,fillOpacity:1}).bindPopup(popup(bus,bus.direction==='up'?`Start: ${bus.terminal}`:'Start: UOG')).addTo(layer);
          L.circleMarker(to,{radius:6,color:'#fff',weight:2,fillColor:color,fillOpacity:1}).bindPopup(popup(bus,bus.direction==='up'?'Destination: UOG':`Destination: ${bus.terminal}`)).addTo(layer);
          for(const point of points)bounds.extend(point);
          drawn++;
          if(bounds.isValid())instance.fitBounds(bounds,{padding:[38,38],maxZoom:14});
        } catch(error:any) {if(signal.aborted||error?.name==='AbortError')return;failed++;}
        if(!signal.aborted)setStatus(`${drawn} of ${valid.length} road ${valid.length===1?'route':'routes'} shown${failed?` · ${failed} unavailable`:''}${missing?` · ${missing} missing a map point or direction`:''}.`);
      }
    })();
    return()=>controller.abort();
  },[routesKey,ready]);

  return <div className="fleet-route-experience"><div className="fleet-route-canvas" ref={container} aria-label="Map showing selected bus routes and shared GPS positions"/><p className="fleet-map-status" role="status">{status}</p><p className="fleet-map-key"><span className="planned-key">🚌 ↑</span> planned direction <span className="gps-key">GPS</span> shared position</p><p className="fleet-map-note">Road directions are estimates between UOG and the selected point; they are not a verified bus route. Bus icons show direction, not live movement.</p></div>;
}
