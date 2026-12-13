'use client';
import {useMemo,useState} from 'react';
import {ArrowDown,ArrowUp,Bus,CalendarDays,Clock,Map,MapPin,Search} from 'lucide-react';
import GoogleWorldMap from '@/components/google-world-map';
import FleetRouteMap from '@/components/fleet-route-map';
import {DOWN_TIMES,UP_TIMES,directionLabel,formatDeparture,hasTerminal,shiftLabel,type BusItem} from '@/lib/buses';

type Selection={kind:'one';id:string}|{kind:'all';direction:'up'|'down'}|null;
export default function FleetBoard({buses,signedIn,mapsKey}:{buses:BusItem[];signedIn:boolean;mapsKey:string}) {
 const [direction,setDirection]=useState<'all'|'up'|'down'|'unspecified'>('all');
 const [shift,setShift]=useState<'all'|'morning'|'evening'>('all');
 const [time,setTime]=useState('all'),[date,setDate]=useState(''),[query,setQuery]=useState(''),[selection,setSelection]=useState<Selection>(null);
 const visible=useMemo(()=>buses.filter(b=>
  (direction==='all'||b.direction===direction)&&
  (shift==='all'||b.shift===shift)&&
  (time==='all'||b.departure===time)&&(!date||b.effective_date===date)&&
  `${b.number} ${b.route} ${b.driver} ${b.terminal||''}`.toLowerCase().includes(query.trim().toLowerCase())
 ),[buses,direction,shift,time,date,query]);
 const selectedBus=selection?.kind==='one'?buses.find(b=>b.id===selection.id):undefined;
 const selectedRoutes=selection?.kind==='one'?(selectedBus?[selectedBus]:[]):selection?.kind==='all'?visible.filter(b=>b.direction===selection.direction):[];
 const availableTimes=[...new Set([...UP_TIMES,...DOWN_TIMES,...buses.map(b=>b.departure)])].sort();
 function showBus(bus:BusItem){setSelection({kind:'one',id:bus.id});requestAnimationFrame(()=>document.getElementById('fleet-map')?.scrollIntoView({behavior:'smooth',block:'start'}));}
 function showGroup(value:'up'|'down'){
  setDirection(value);setShift('all');setTime('all');setDate('');setQuery('');setSelection({kind:'all',direction:value});
  requestAnimationFrame(()=>document.getElementById('fleet-map')?.scrollIntoView({behavior:'smooth',block:'start'}));
 }
 function pickTime(value:'up'|'down',slot:string){setDirection(value);setShift('all');setTime(slot);setDate('');setSelection(null);}
 const timetable=(title:string,way:'up'|'down',times:readonly string[])=>
  <div className={`schedule-card ${way}`}><div className="schedule-head"><span className="schedule-icon">{way==='up'?<ArrowUp size={19}/>:<ArrowDown size={19}/>}</span><div><strong>{title}</strong><small>{way==='up'?'Cities and stops → University':'University → cities and stops'}</small></div></div><div className="schedule-times">{times.map(t=><button type="button" key={`${way}-${t}`} aria-pressed={direction===way&&time===t} onClick={()=>pickTime(way,t)}>{formatDeparture(t)}{t==='12:00'&&<small>noon</small>}</button>)}</div><button className="schedule-all" type="button" disabled={!buses.some(b=>b.direction===way)} onClick={()=>showGroup(way)}><Map size={16}/> Show all {way.toUpperCase()} routes</button></div>;
 return <>
  <section className="panel schedule-panel"><div className="fleet-section-title"><div><span className="eyebrow">SERVICE TIMES</span><h2>UP &amp; DOWN departures</h2></div><Clock size={21}/></div><p className="fleet-intro">Requested time categories in Pakistan time. Buses appear only after a coordinator assigns them; confirm the schedule before travelling.</p><div className="schedule-grid">{timetable('UP · To university','up',UP_TIMES)}{timetable('DOWN · From university','down',DOWN_TIMES)}</div></section>
  <div className="fleet-grid fleet-board-grid"><section className="panel" id="fleet-map"><div className="fleet-section-title"><div><span className="eyebrow">WORLD MAP</span><h2>{selection?'Selected bus directions':'Explore the map'}</h2></div>{selection&&<button className="fleet-back-map" type="button" onClick={()=>setSelection(null)}><Map size={15}/> Google map</button>}</div>
   {selectedBus&&<div className="selected-bus-details"><strong><Bus size={17}/> {selectedBus.number}</strong><span>{directionLabel(selectedBus.direction)} · {shiftLabel(selectedBus.shift)} · {formatDeparture(selectedBus.departure)} PKT</span><span dir="auto">{selectedBus.route}{selectedBus.terminal?` · ${selectedBus.terminal}`:''}</span><small>{selectedBus.effective_date} · Driver: {selectedBus.driver}{selectedBus.phone!=='Not provided'&&<> · <a href={'tel:'+selectedBus.phone.replace(/[^+0-9]/g,'')}>{selectedBus.phone}</a></>}</small></div>}
   {selection?.kind==='all'&&<p className="fleet-selection-label">Showing {selection.direction.toUpperCase()} buses matching the current filters.</p>}
   {selection?<FleetRouteMap routeBuses={selectedRoutes} buses={buses}/>:<GoogleWorldMap apiKey={mapsKey} buses={buses} compact/>}
   {!selection&&<p className="tiny-note">Choose a bus below to see its route. Shared GPS appears only after a phone shares its location.</p>}
  </section><section className="panel fleet-chart"><div className="fleet-section-title"><div><span className="eyebrow">ASSIGNMENT CHART</span><h2>Find a bus</h2></div><span className="fleet-count">{visible.length} shown</span></div>
   <div className="fleet-filter-label">Direction</div><div className="fleet-filter-pills" role="group" aria-label="Filter by direction">{([['all','All'],['up','UP'],['down','DOWN'],['unspecified','Not set']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={direction===value} onClick={()=>{setDirection(value);setTime('all')}}>{label}</button>)}</div>
   <div className="fleet-filter-label">Category</div><div className="fleet-filter-pills" role="group" aria-label="Filter by time category">{([['all','All'],['morning','Morning'],['evening','Evening']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={shift===value} onClick={()=>setShift(value)}>{label}</button>)}</div>
   <div className="fleet-filter-row"><label><Clock size={15}/><span>Departure</span><select value={time} onChange={e=>setTime(e.target.value)}><option value="all">All times</option>{availableTimes.map(t=><option key={t} value={t}>{formatDeparture(t)}{t==='12:00'?' (noon)':''}</option>)}</select></label><label><CalendarDays size={15}/><span>Date</span><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label></div>
   <div className="fleet-search"><Search size={17}/><input dir="auto" aria-label="Search bus, route, city or driver" placeholder="Search bus, route, city or driver" value={query} onChange={e=>setQuery(e.target.value)}/></div>
   <div className="bus-table-scroll"><table className="bus-table fleet-table"><thead><tr><th>Bus</th><th>Direction / category</th><th>Departure</th><th>Route &amp; driver</th><th>Map</th></tr></thead><tbody>{visible.map(b=><tr key={b.id}><td><strong>{b.number}</strong><small>{b.status}</small></td><td><strong>{directionLabel(b.direction)}</strong><small>{shiftLabel(b.shift)}</small></td><td><strong>{formatDeparture(b.departure)}</strong><small>{b.effective_date} · PKT</small></td><td><strong dir="auto">{b.route}</strong><small dir="auto">{b.driver}</small>{b.phone!=='Not provided'&&<a href={'tel:'+b.phone.replace(/[^+0-9]/g,'')}>{b.phone}</a>}</td><td><button className="view-bus-route" type="button" onClick={()=>showBus(b)}><MapPin size={14}/> View route</button>{!hasTerminal(b)&&<small>Map point needed</small>}</td></tr>)}</tbody></table>{!visible.length&&<p className="empty-small">{signedIn?'No buses match these filters. A coordinator can add or update an assignment.':'Sign in to see bus assignments and their directions.'}</p>}</div>
   <p className="tiny-note">Assignments and driver details are coordinator-managed. Times and routes must be confirmed before travel.</p>
  </section></div>
 </>;
}
