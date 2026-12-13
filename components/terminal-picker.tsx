'use client';
import {useState} from 'react';
import {MapPin,Search} from 'lucide-react';

type Place = {label:string;latitude:number;longitude:number;nearby:boolean};
export default function TerminalPicker({value,latitude,longitude,onChange}:{
  value:string;latitude:number|null;longitude:number|null;
  onChange:(value:string,latitude:number|null,longitude:number|null)=>void;
}) {
  const [matches,setMatches]=useState<Place[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function search() {
    if (value.trim().length < 2) {setMessage('Enter at least two letters, then search.');return;}
    setBusy(true);setMessage('Searching for places…');setMatches([]);
    try {
      const params=new URLSearchParams({q:value.trim(),limit:'8',lat:'32.64154',lon:'74.16544',zoom:'8',location_bias_scale:'0.3'});
      const response=await fetch(`https://photon.komoot.io/api/?${params}`);
      if(!response.ok)throw new Error('Place search is unavailable. Try again later.');
      const data:any=await response.json();
      const places:Place[]=(data.features||[]).flatMap((item:any)=>{
        const c=item.geometry?.coordinates,p=item.properties||{};
        if(!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1]))return [];
        const parts=[p.name,[p.housenumber,p.street].filter(Boolean).join(' '),p.district,p.city,p.state,p.country].filter(Boolean);
        const label=[...new Set(parts)].join(', ')||value;
        const latDiff=(c[1]-32.64154)*111,lonDiff=(c[0]-74.16544)*94;
        return [{label,latitude:c[1],longitude:c[0],nearby:Math.hypot(latDiff,lonDiff)<=100}];
      });
      places.sort((a,b)=>Number(b.nearby)-Number(a.nearby));
      setMatches(places);setMessage(places.length?'Select the correct point below.':'No place found. Try a more complete address.');
    } catch (error:any) {setMessage(error.message||'Place search is unavailable.');}
    finally {setBusy(false);}
  }
  const selected=latitude!==null&&longitude!==null;
  return <div className="terminal-picker">
    <label className="field-label">City, stop or destination for the map
      <div className="terminal-entry"><input dir="auto" value={value} placeholder="e.g. Wazirabad, Pakistan" onChange={e=>{onChange(e.target.value,null,null);setMatches([]);setMessage('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();search()}}}/><button type="button" disabled={busy} onClick={search}><Search size={16}/> {busy?'Searching…':'Find place'}</button></div>
    </label>
    {selected&&<p className="terminal-confirmed"><MapPin size={15}/> Map point selected: {latitude.toFixed(5)}, {longitude.toFixed(5)}</p>}
    {message&&<p className="terminal-help" role="status">{message}</p>}
    {matches.length>0&&<div className="terminal-results" aria-label="Matching map points">{matches.map((p,i)=><button type="button" key={`${p.latitude}-${p.longitude}-${i}`} onClick={()=>{onChange(p.label,p.latitude,p.longitude);setMatches([]);setMessage('Map point selected. Save the bus assignment to apply it.')}}><MapPin size={15}/><span dir="auto">{p.label}</span><small>{p.nearby?'NEAR UOG':'WORLDWIDE'}</small></button>)}</div>}
    {!selected&&<p className="terminal-help">Choose a result to enable this bus’s route on the map. You can save the assignment and add a point later.</p>}
  </div>;
}
