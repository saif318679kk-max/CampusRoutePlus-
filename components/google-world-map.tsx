'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Bus,Crosshair,Globe2,Layers,MapPin,Navigation,RotateCcw,Search} from 'lucide-react';
import WorldMap,{type MapBus} from '@/components/world-map';

const CAMPUS={lat:32.64154,lng:74.16544};
let googleLoader:Promise<any>|null=null;
function loadGoogle(key:string){
 if((window as any).google?.maps?.importLibrary)return Promise.resolve((window as any).google);
 if(googleLoader)return googleLoader;
 googleLoader=new Promise((resolve,reject)=>{
  const w=window as any;let timer:number;
  w.campusRouteMapsReady=()=>{clearTimeout(timer);resolve(w.google)};
  w.gm_authFailure=()=>{clearTimeout(timer);window.dispatchEvent(new Event('campusroute-maps-auth-failure'));reject(new Error('Google Maps could not authenticate.'))};
  const script=document.createElement('script');script.async=true;script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=campusRouteMapsReady`;
  script.onerror=()=>{clearTimeout(timer);reject(new Error('Google Maps could not load.'))};
  timer=window.setTimeout(()=>reject(new Error('Google Maps took too long to load.')),20000);document.head.appendChild(script);
 });return googleLoader;
}
function distanceKm(point:{lat:number,lng:number}){
 const rad=Math.PI/180,dlat=(point.lat-CAMPUS.lat)*rad,dlon=(point.lng-CAMPUS.lng)*rad;
 const h=Math.sin(dlat/2)**2+Math.cos(CAMPUS.lat*rad)*Math.cos(point.lat*rad)*Math.sin(dlon/2)**2;
 return 12742*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));
}
type Place={label:string;point:{lat:number;lng:number};km:number};
function GoogleMap({apiKey,buses,compact,onUnavailable}:{apiKey:string;buses:MapBus[];compact?:boolean;onUnavailable:()=>void}){
 const mapEl=useRef<HTMLDivElement|null>(null),map=useRef<any>(null),google=useRef<any>(null),markers=useRef<any[]>([]),lines=useRef<any[]>([]),circle=useRef<any>(null),picking=useRef(false);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[start,setStart]=useState('University of Gujrat, Hafiz Hayat Campus'),[destination,setDestination]=useState(''),[startPoint,setStartPoint]=useState<Place|null>(null),[destinationPoint,setDestinationPoint]=useState<Place|null>(null),[places,setPlaces]=useState<Place[]>([]),[searching,setSearching]=useState(false),[pickMode,setPickMode]=useState(false),[showRegion,setShowRegion]=useState(false),[mapType,setMapType]=useState<'roadmap'|'hybrid'>('roadmap'),[journey,setJourney]=useState<{km:number;minutes:number}|null>(null);
 useEffect(()=>{let active=true;const fail=()=>{if(active)onUnavailable()};window.addEventListener('campusroute-maps-auth-failure',fail);loadGoogle(apiKey).then(g=>{if(!active||!mapEl.current)return;google.current=g;map.current=new g.maps.Map(mapEl.current,{center:CAMPUS,zoom:14,mapTypeControl:true,streetViewControl:true,fullscreenControl:true,tilt:45});
  circle.current=new g.maps.Circle({map:map.current,center:CAMPUS,radius:100000,strokeColor:'#0b9387',strokeWeight:2,fillColor:'#0b9387',fillOpacity:.07,visible:false});
  map.current.addListener('click',(event:any)=>{if(!picking.current||!event.latLng)return;const point={lat:event.latLng.lat(),lng:event.latLng.lng()},p={label:`Pinned destination (${point.lat.toFixed(5)}, ${point.lng.toFixed(5)})`,point,km:distanceKm(point)};clearRoute();setDestination(p.label);setDestinationPoint(p);picking.current=false;setPickMode(false);setError('Destination pinned. Select Find road route.');});setReady(true);
 }).catch(fail);return()=>{active=false;window.removeEventListener('campusroute-maps-auth-failure',fail);markers.current.forEach(m=>m.setMap(null));lines.current.forEach(l=>l.setMap(null));circle.current?.setMap(null);map.current=null}},[apiKey]);
 const markerData=JSON.stringify(buses.map(b=>[b.id,b.number,b.route,b.latitude,b.longitude,b.location_updated_at,!!b.location_updated_at&&Date.now()-Date.parse(b.location_updated_at)<120000]));
 useEffect(()=>{if(!ready||!map.current||!google.current)return;markers.current.forEach(m=>m.setMap(null));markers.current=[];
  for(const b of buses){if(b.latitude==null||b.longitude==null)continue;const fresh=!!b.location_updated_at&&Date.now()-Date.parse(b.location_updated_at)<120000;
   const marker=new google.current.maps.Marker({position:{lat:b.latitude,lng:b.longitude},map:map.current,title:`${b.number} · ${fresh?'recent GPS':'last known GPS'}`,label:'🚌'});
   const content=document.createElement('div');content.textContent=`${b.number} · ${b.route} · ${fresh?'Recent GPS':'Last known position'}`;
   const info=new google.current.maps.InfoWindow({content});marker.addListener('click',()=>info.open({anchor:marker,map:map.current}));markers.current.push(marker);
  }
 },[markerData,ready]);
 async function geocode(query:string):Promise<Place[]>{
  const g=google.current,{Geocoder}=await g.maps.importLibrary('geocoding');
  const bounds=new g.maps.LatLngBounds({lat:CAMPUS.lat-.9,lng:CAMPUS.lng-1.07},{lat:CAMPUS.lat+.9,lng:CAMPUS.lng+1.07});
  const result=await new Geocoder().geocode({address:query,bounds});
  const found:Place[]=result.results.map((r:any)=>{const point={lat:r.geometry.location.lat(),lng:r.geometry.location.lng()};return {label:r.formatted_address,point,km:distanceKm(point)}});
  if(!found.length)throw new Error('No matching place found. Try a fuller address or choose a point on the map.');
  return found.sort((a,b)=>Number(b.km<=100)-Number(a.km<=100));
 }
 function clearRoute(){setJourney(null);lines.current.forEach(l=>l.setMap(null));lines.current=[];}
 async function findPlaces(){if(!destination.trim()){setError('Enter a destination first.');return}setSearching(true);try{setPlaces(await geocode(destination));setError('Choose a destination. Places within 100 km of UOG appear first.')}catch(e:any){setError(e.message||'Place search is unavailable.')}finally{setSearching(false)}}
 async function route(){if(!start.trim()||!destination.trim()){setError('Enter both the starting point and destination.');return}setSearching(true);setError('');setJourney(null);try{
  const a=startPoint?.label===start?startPoint:(await geocode(start))[0],b=destinationPoint?.label===destination?destinationPoint:(await geocode(destination))[0];
  const {Route}=await google.current.maps.importLibrary('routes');const result=await Route.computeRoutes({origin:a.point,destination:b.point,travelMode:'DRIVING',fields:['path','distanceMeters','durationMillis']});
  if(!result.routes?.length)throw new Error('No road route was found. Try a more complete address.');lines.current.forEach(l=>l.setMap(null));lines.current=result.routes[0].createPolylines();lines.current.forEach(l=>l.setMap(map.current));
  const bounds=new google.current.maps.LatLngBounds();result.routes[0].path.forEach((p:any)=>bounds.extend(p));map.current.fitBounds(bounds);
  setJourney({km:result.routes[0].distanceMeters/1000,minutes:result.routes[0].durationMillis/60000});setError(`From: ${a.label} · To: ${b.label}`);
 }catch(e:any){setError(e.message||'Could not calculate the route. Check that Google Geocoding and Routes are enabled.')}finally{setSearching(false)}}
 function locate(){if(!navigator.geolocation){setError('Location is unavailable on this device.');return}navigator.geolocation.getCurrentPosition(pos=>{const point={lat:pos.coords.latitude,lng:pos.coords.longitude},p={label:'My current location',point,km:distanceKm(point)};clearRoute();setStart(p.label);setStartPoint(p);map.current?.panTo(point);map.current?.setZoom(15)},()=>setError('Location permission was denied or unavailable.'))}
 return <div className={'world-map-experience '+(compact?'world-compact':'')}>
  {!compact&&<div className="world-search"><div className="world-search-head"><div><span className="eyebrow">PLAN YOUR JOURNEY</span><strong>Where would you like to go?</strong></div><button className="location-button" onClick={locate}><Crosshair size={15}/> My location</button></div><div className="world-fields"><label><span>FROM</span><input dir="auto" value={start} onChange={e=>{setStart(e.target.value);setStartPoint(null);clearRoute()}}/></label><label><span>TO</span><input dir="auto" value={destination} onChange={e=>{setDestination(e.target.value);setDestinationPoint(null);setPlaces([]);clearRoute()}} placeholder="City, stop, street, or address" onKeyDown={e=>{if(e.key==='Enter')route()}}/></label><button className="primary world-find" onClick={route} disabled={!ready||searching}><Navigation size={16}/>{searching?'Searching…':'Find road route'}<ArrowRight size={15}/></button></div><div className="world-search-help"><div className="map-search-actions"><button onClick={findPlaces} disabled={!ready||searching}><Globe2 size={14}/> Search places</button><button onClick={()=>{picking.current=!picking.current;setPickMode(picking.current);setError(picking.current?'Tap a destination on the map.':'Map selection cancelled.')}}><MapPin size={14}/> {pickMode?'Cancel map selection':'Choose on map'}</button></div><span>Nearby first · worldwide available</span></div>{places.length>0&&<div className="place-results">{places.map((p,i)=><button key={i} onClick={()=>{clearRoute();setDestination(p.label);setDestinationPoint(p);setPlaces([]);map.current.panTo(p.point);map.current.setZoom(15);setError('Destination selected. Select Find road route.')}}><MapPin size={15}/><span dir="auto">{p.label}</span><small>{p.km<=100?'NEAR UOG':'WORLDWIDE'}</small></button>)}</div>}{journey&&<div className="world-journey"><strong>{journey.km.toFixed(1)} km</strong><span>about {Math.max(1,Math.round(journey.minutes))} min by road</span><small>Road estimate, not a university bus timetable.</small></div>}{error&&<p className="world-message" role="status" dir="auto">{error}</p>}</div>}
  <div className="map-view-switch" role="group" aria-label="Map view"><button type="button" aria-pressed={mapType==='roadmap'} onClick={()=>{setMapType('roadmap');map.current?.setMapTypeId('roadmap')}}><MapPin size={15}/> Map</button><button type="button" aria-pressed={mapType==='hybrid'} onClick={()=>{setMapType('hybrid');map.current?.setMapTypeId('hybrid')}}><Layers size={15}/> Satellite</button></div>
  <div className="world-map-frame"><div className="world-map-label"><span className="dot"/> GOOGLE MAPS</div><div ref={mapEl} className="world-map-canvas" aria-label="Google Map showing shared bus GPS positions"/>{!ready&&<div className="world-map-loading"><Globe2 size={24}/><strong>Loading Google Maps…</strong></div>}<div className="world-map-actions"><button onClick={()=>{map.current?.setCenter(CAMPUS);map.current?.setZoom(16)}}><RotateCcw size={14}/> UOG</button><button onClick={()=>{map.current?.setCenter({lat:20,lng:30});map.current?.setZoom(2)}}><Globe2 size={14}/> World</button><button aria-pressed={showRegion} onClick={()=>{const v=!showRegion;setShowRegion(v);circle.current?.setVisible(v);if(v){map.current?.setCenter(CAMPUS);map.current?.setZoom(7)}}}>100 km</button></div></div>
  <div className="world-map-foot"><span>🚌 Shared bus position · old locations are marked as last known</span><span>Google Maps</span></div>
 </div>
}
const CAMPUS_SEARCH='University of Gujrat, Hafiz Hayat Campus';
type PreviewMode='google'|'satellite'|'tracking';

// Google Maps' embeddable public map can be explored without an API key. It
// cannot accept CampusRoute's custom markers or route lines, so keep those in
// the interactive tracking view until the owner connects the Maps API.
function MapWithoutGoogleKey({buses,compact}:{buses:MapBus[];compact:boolean}){
 const [mode,setMode]=useState<PreviewMode>('google');
 const [trackingMounted,setTrackingMounted]=useState(false);
 const [query,setQuery]=useState(CAMPUS_SEARCH),[mapQuery,setMapQuery]=useState(CAMPUS_SEARCH);
 useEffect(()=>{if(mode==='tracking'&&trackingMounted){const timer=window.setTimeout(()=>window.dispatchEvent(new Event('resize')),100);return()=>window.clearTimeout(timer)}},[mode,trackingMounted]);
 const select=(next:PreviewMode)=>{if(next==='tracking')setTrackingMounted(true);setMode(next)};
 const params=new URLSearchParams({q:mapQuery,hl:'en',z:'17',t:mode==='satellite'?'h':'m',output:'embed'});
 return <div className={'map-explorer '+(compact?'world-compact':'')}>
  <div className="map-view-switch" role="group" aria-label="Choose map view">
   <button type="button" aria-pressed={mode==='google'} onClick={()=>select('google')}><MapPin size={15}/> Google map</button>
   <button type="button" aria-pressed={mode==='satellite'} onClick={()=>select('satellite')}><Layers size={15}/> Satellite</button>
   <button type="button" aria-pressed={mode==='tracking'} onClick={()=>select('tracking')}><Bus size={15}/> Bus &amp; routes</button>
  </div>
  {mode!=='tracking'&&<div className="google-explorer">
   <form className="google-explorer-search" onSubmit={e=>{e.preventDefault();if(query.trim())setMapQuery(query.trim())}}>
    <label className="sr-only" htmlFor={compact?'google-map-search-fleet':'google-map-search'}>Search anywhere on Google Maps</label>
    <Search size={17}/><input id={compact?'google-map-search-fleet':'google-map-search'} dir="auto" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search a place anywhere in the world"/>
    <button type="submit">Search</button>
   </form>
   <div className="world-map-frame google-embed-frame">
    <iframe key={mode+mapQuery} title={mode==='satellite'?'Google Maps satellite view':'Google Maps world map'} src={`https://maps.google.com/maps?${params.toString()}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
   </div>
   <div className="google-explorer-foot"><span>Explore Google's map worldwide. Zoom in for streets, buildings and places.</span><button type="button" onClick={()=>{setQuery(CAMPUS_SEARCH);setMapQuery(CAMPUS_SEARCH)}}><RotateCcw size={13}/> UOG</button></div>
   <p className="google-explorer-note">For shared bus positions and route lines, choose <strong>Bus &amp; routes</strong>. Switching Google views returns to your last searched place.</p>
  </div>}
  {trackingMounted&&<div hidden={mode!=='tracking'}><WorldMap buses={buses} compact={compact}/></div>}
 </div>
}

export default function GoogleWorldMap({apiKey,buses,compact=false}:{apiKey:string;buses:MapBus[];compact?:boolean}){
 const [unavailable,setUnavailable]=useState(false);
 if(!apiKey||unavailable)return <MapWithoutGoogleKey buses={buses} compact={compact}/>;
 return <GoogleMap apiKey={apiKey} buses={buses} compact={compact} onUnavailable={()=>setUnavailable(true)}/>;
}
