'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crosshair, Globe2, MapPin, Navigation, RotateCcw } from 'lucide-react';
import type { Map as LibreMap, Marker as LibreMarker } from 'maplibre-gl';

type Coordinates = [number, number];
export type MapBus = { id: string; number: string; route: string; latitude: number | null; longitude: number | null; location_updated_at: string | null };
type Place = { label: string; coordinates: Coordinates; km?: number };
type MapLibrary = typeof import('maplibre-gl');
const CAMPUS: Place = { label: 'UOG Hafiz Hayat Campus', coordinates: [74.16544, 32.64154] };
// MapLibre 5 needs this plugin to shape Urdu/Arabic map labels. It is hosted
// with the app so labels do not depend on a third-party script CDN.
let rtlReady: Promise<void> | null = null;
function prepareRtlText(lib: MapLibrary) {
  if (!rtlReady) {
    rtlReady = lib.getRTLTextPluginStatus() === 'loaded'
      ? Promise.resolve()
      : lib.setRTLTextPlugin('/vendor/mapbox-gl-rtl-text.js', false);
  }
  return rtlReady;
}
function campusDistance(coordinates: Coordinates) {
  const rad = Math.PI / 180, lat1 = CAMPUS.coordinates[1] * rad, lat2 = coordinates[1] * rad;
  const dlat = (coordinates[1] - CAMPUS.coordinates[1]) * rad, dlon = (coordinates[0] - CAMPUS.coordinates[0]) * rad;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
function priorityRing() {
  const rad = Math.PI / 180, angle = 100 / 6371, lat = CAMPUS.coordinates[1] * rad, lon = CAMPUS.coordinates[0] * rad;
  return Array.from({length: 73}, (_, i) => {
    const bearing = i * 5 * rad;
    const latitude = Math.asin(Math.sin(lat) * Math.cos(angle) + Math.cos(lat) * Math.sin(angle) * Math.cos(bearing));
    const longitude = lon + Math.atan2(Math.sin(bearing) * Math.sin(angle) * Math.cos(lat), Math.cos(angle) - Math.sin(lat) * Math.sin(latitude));
    return [longitude / rad, latitude / rad];
  });
}
const emptyLine = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } } as const;

function gpsFresh(value: string | null) {
  const t = value ? new Date(value).getTime() : 0;
  return t > 0 && Date.now() - t < 120000;
}

export default function WorldMap({ buses, compact = false }: { buses: MapBus[]; compact?: boolean }) {
  const mapElement = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LibreMap | null>(null);
  const flatMapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const flatBusMarkers = useRef<any[]>([]);
  const flatRouteLayers = useRef<any[]>([]);
  const flatCircle = useRef<any>(null);
  const libRef = useRef<MapLibrary | null>(null);
  const markers = useRef<LibreMarker[]>([]);
  const pinMarkers = useRef<LibreMarker[]>([]);
  const pickedRef = useRef(false);
  const lastGeocode = useRef(0);
  const [ready, setReady] = useState(false);
  const [flatMap, setFlatMap] = useState(false);
  const [mapError, setMapError] = useState('');
  const [start, setStart] = useState(CAMPUS.label);
  const [destination, setDestination] = useState('');
  const [startPoint, setStartPoint] = useState<Place | null>(CAMPUS);
  const [destinationPoint, setDestinationPoint] = useState<Place | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [showRegion, setShowRegion] = useState(false);
  const [journey, setJourney] = useState<{km: number; minutes: number} | null>(null);

  useEffect(() => {
    let disposed = false;
    let map: LibreMap | null = null;
    async function setup() {
      try {
        const lib = await import('maplibre-gl');
        if (disposed || !mapElement.current) return;
        libRef.current = lib;
        await prepareRtlText(lib);
        if (disposed || !mapElement.current) return;
        map = new lib.Map({ container: mapElement.current, style: 'https://tiles.openfreemap.org/styles/liberty', center: CAMPUS.coordinates, zoom: 16, pitch: 0, bearing: 0, attributionControl: { compact: true } });
        mapRef.current = map;
        map.addControl(new lib.NavigationControl({ visualizePitch: true }), 'top-right');
        map.on('load', () => {
          if (!map) return;
          try { map.setProjection({ type: 'globe' }); } catch { /* A planar map remains useful on older devices. */ }
          map.addSource('priority-region', { type: 'geojson', data: {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[priorityRing()]}} as any });
          map.addLayer({id:'priority-fill',type:'fill',source:'priority-region',layout:{visibility:'none'},paint:{'fill-color':'#0b9387','fill-opacity':0.08}});
          map.addLayer({id:'priority-line',type:'line',source:'priority-region',layout:{visibility:'none'},paint:{'line-color':'#0b9387','line-width':2,'line-dasharray':[3,2]}});
          map.addSource('journey', { type: 'geojson', data: emptyLine as any });
          map.addLayer({ id: 'journey-outline', type: 'line', source: 'journey', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 } });
          map.addLayer({ id: 'journey-line', type: 'line', source: 'journey', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#0b9387', 'line-width': 5 } });
          // Liberty contains its own building extrusions; this adds them when a style lacks them.
          const style = map.getStyle();
          const source = style.sources?.openmaptiles ? 'openmaptiles' : style.sources?.openfreemap ? 'openfreemap' : null;
          if (source && !style.layers.some(layer => layer.type === 'fill-extrusion')) {
            map.addLayer({ id: 'campusroute-buildings', source, 'source-layer': 'building', type: 'fill-extrusion', minzoom: 14, paint: { 'fill-extrusion-color': '#d1c5ad', 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.76 } });
          }
          setReady(true);
        });
        map.on('click', event => {
          if (!pickedRef.current) return;
          const point: Place = { label: `Pinned destination (${event.lngLat.lat.toFixed(5)}, ${event.lngLat.lng.toFixed(5)})`, coordinates: [event.lngLat.lng, event.lngLat.lat] };
          clearRoute(); setDestination(point.label); setDestinationPoint(point); setPickMode(false); pickedRef.current = false;
          setMessage('Destination pinned. Select Find road route to continue.');
        });
        map.on('error', event => { if (!map?.loaded() && event.error) setMapError('Map tiles could not load. Check your internet connection and try again.'); });
      } catch (error) {
        console.warn('Interactive map could not start; using the 2D map.', error);
        // Devices without WebGL can still explore an interactive, two-dimensional map.
        try {
          if (disposed || !mapElement.current) return;
          mapElement.current.replaceChildren(); mapElement.current.classList.remove('maplibregl-map');
          const module = await import('leaflet'); const L: any = module.default || module;
          if (disposed || !mapElement.current) return;
          leafletRef.current = L;
          const flat = L.map(mapElement.current, { zoomControl: true }).setView([CAMPUS.coordinates[1], CAMPUS.coordinates[0]], 16);
          flatMapRef.current = flat;
          flatCircle.current = L.circle([CAMPUS.coordinates[1], CAMPUS.coordinates[0]], {radius:100000,color:'#0b9387',weight:2,dashArray:'6 5',fillOpacity:0}).addTo(flat); flatCircle.current.setStyle({opacity:0});
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(flat);
          flat.on('click', (event: any) => {
            if (!pickedRef.current) return;
            const point: Place = { label: `Pinned destination (${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)})`, coordinates: [event.latlng.lng, event.latlng.lat] };
            clearRoute(); setDestination(point.label); setDestinationPoint(point); setPickMode(false); pickedRef.current = false;
            setMessage('Destination pinned. Select Find road route to continue.');
          });
          setFlatMap(true); setReady(true); setMapError('');
        } catch { if (!disposed) setMapError('The map could not start on this device. Check your internet connection or try another browser.'); }
      }
    }
    setup();
    return () => { disposed = true; markers.current.forEach(m => m.remove()); pinMarkers.current.forEach(m => m.remove()); map?.remove(); mapRef.current = null; flatMapRef.current?.remove(); flatMapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map?.getLayer('priority-fill')) {
      map.setLayoutProperty('priority-fill', 'visibility', showRegion ? 'visible' : 'none');
      map.setLayoutProperty('priority-line', 'visibility', showRegion ? 'visible' : 'none');
    }
    flatCircle.current?.setStyle({opacity:showRegion ? 1 : 0, fillOpacity:showRegion ? 0.08 : 0});
  }, [showRegion, ready]);

  const markersKey = JSON.stringify(buses.map(bus => [bus.id, bus.number, bus.route, bus.latitude, bus.longitude, bus.location_updated_at, gpsFresh(bus.location_updated_at)]));
  useEffect(() => {
    const map = mapRef.current, lib = libRef.current;
    if (!ready) return;
    if (flatMapRef.current && leafletRef.current) {
      const flat = flatMapRef.current, L = leafletRef.current;
      flatBusMarkers.current.forEach(marker => marker.remove()); flatBusMarkers.current = [];
      for (const bus of buses) {
        if (bus.latitude == null || bus.longitude == null || !Number.isFinite(bus.latitude) || !Number.isFinite(bus.longitude)) continue;
        const fresh = gpsFresh(bus.location_updated_at);
        const label = document.createElement('div'); label.textContent = `${bus.number} · ${bus.route} · ${fresh ? 'Recent GPS' : 'Last known position'}`;
        const icon = L.divIcon({ className: '', html: `<div class="bus-map-marker ${fresh ? '' : 'stale'}">🚌</div>`, iconSize: [35,35] });
        flatBusMarkers.current.push(L.marker([bus.latitude,bus.longitude], { icon }).bindPopup(label).addTo(flat));
      }
      return;
    }
    if (!map || !lib) return;
    markers.current.forEach(marker => marker.remove());
    markers.current = [];
    for (const bus of buses) {
      if (bus.latitude == null || bus.longitude == null || !Number.isFinite(bus.latitude) || !Number.isFinite(bus.longitude)) continue;
      const fresh = gpsFresh(bus.location_updated_at);
      const el = document.createElement('button'); el.className = `bus-map-marker ${fresh ? '' : 'stale'}`; el.type = 'button'; el.setAttribute('aria-label', `${bus.number}, ${fresh ? 'recent GPS' : 'last known position'}`); el.textContent = '🚌';
      const popup = new lib.Popup({ offset: 22 }).setText(`${bus.number} · ${bus.route} · ${fresh ? 'Recent GPS' : 'Last known position'} · ${bus.location_updated_at ? new Date(bus.location_updated_at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }) : 'Time unavailable'}`);
      markers.current.push(new lib.Marker({ element: el }).setLngLat([bus.longitude, bus.latitude]).setPopup(popup).addTo(map));
    }
  }, [markersKey, ready]);

  async function searchPlaces(query: string): Promise<Place[]> {
    const text = query.trim();
    if (text.length < 2) throw new Error('Enter at least two characters to search for a place.');
    const key = `campusroute-photon-v1:${text.toLowerCase()}`;
    try { const saved = sessionStorage.getItem(key); if (saved) return JSON.parse(saved); } catch {}
    const delay = Math.max(0, 1100 - (Date.now() - lastGeocode.current));
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    lastGeocode.current = Date.now();
    // A location bias, not a geographic filter: global matches remain available.
    const params = new URLSearchParams({ q: text, limit: '8', lat: String(CAMPUS.coordinates[1]), lon: String(CAMPUS.coordinates[0]), zoom: '8', location_bias_scale: '0.3' });
    const res = await fetch(`https://photon.komoot.io/api/?${params}`);
    if (!res.ok) throw new Error('Place search is temporarily unavailable. Try again, or choose a point on the map.');
    const body: any = await res.json();
    const found: Place[] = (body.features || []).flatMap((item: any) => {
      const c = item.geometry?.coordinates, p = item.properties || {};
      if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) return [];
      const address = [p.name, [p.housenumber,p.street].filter(Boolean).join(' '), p.district, p.city, p.state, p.country].filter(Boolean);
      const label = [...new Set(address)].join(', ') || text;
      const coordinates: Coordinates = [c[0],c[1]];
      return [{label,coordinates,km:campusDistance(coordinates)}];
    });
    if (!found.length) throw new Error(`No place found for “${text}”. Try a fuller address or choose a point on the map.`);
    // Stable sort: matches within 100 km are shown first; all other matches remain available.
    found.sort((a,b) => Number((b.km ?? Infinity) <= 100) - Number((a.km ?? Infinity) <= 100));
    try { sessionStorage.setItem(key, JSON.stringify(found)); } catch {}
    return found;
  }
  async function geocode(query: string): Promise<Place> { return (await searchPlaces(query))[0]; }
  async function findPlaces() {
    setBusy(true); setMessage('Searching for places…'); setPlaces([]);
    try { const matches = await searchPlaces(destination); setPlaces(matches); setMessage('Choose the right destination below. Places within 100 km of UOG appear first.'); }
    catch (error: any) { setMessage(error.message || 'Place search is unavailable.'); }
    finally { setBusy(false); }
  }
  function choosePlace(point: Place) {
    clearRoute(); setDestination(point.label); setDestinationPoint(point); setPlaces([]);
    mapRef.current?.flyTo({center:point.coordinates,zoom:15});
    flatMapRef.current?.setView([point.coordinates[1],point.coordinates[0]],15);
    setMessage('Destination selected. Select Find road route to continue.');
  }

  function clearRoute() {
    setJourney(null);
    const source=mapRef.current?.getSource('journey') as any; source?.setData(emptyLine);
    pinMarkers.current.forEach(marker=>marker.remove()); pinMarkers.current=[];
    flatRouteLayers.current.forEach(layer=>layer.remove()); flatRouteLayers.current=[];
  }
  async function findRoute() {
    if (!start.trim() || !destination.trim()) { setMessage('Enter both places, or choose a destination on the map.'); return; }
    if (!ready || !(mapRef.current || flatMapRef.current)) { setMessage('Please wait for the map to load.'); return; }
    setBusy(true); setMessage('Finding your route…'); setJourney(null);
    try {
      const a = startPoint && startPoint.label === start ? startPoint : await geocode(start);
      const b = destinationPoint && destinationPoint.label === destination ? destinationPoint : await geocode(destination);
      const permit = await fetch('/api/route-permit',{method:'POST'});
      if(!permit.ok) { const body:any=await permit.json(); throw new Error(body.error || 'The route service is busy. Please try again.'); }
      const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.coordinates.join(',')};${b.coordinates.join(',')}?overview=full&geometries=geojson&steps=false`);
      const body: any = await response.json();
      if (!response.ok || body.code !== 'Ok' || !body.routes?.length) throw new Error('No road route was found. Try a different place or destination.');
      const result = body.routes[0], map = mapRef.current, lib = libRef.current;
      if (map && lib) {
        (map.getSource('journey') as any).setData({ type: 'Feature', properties: {}, geometry: result.geometry });
        pinMarkers.current.forEach(marker => marker.remove());
        pinMarkers.current = [new lib.Marker({ color: '#0b9387' }).setLngLat(a.coordinates).addTo(map), new lib.Marker({ color: '#f0a65a' }).setLngLat(b.coordinates).addTo(map)];
        const bounds = new lib.LngLatBounds();
        for (const c of result.geometry.coordinates) bounds.extend(c);
        map.fitBounds(bounds, { padding: 65, maxZoom: 15, duration: 900 });
      } else if (flatMapRef.current && leafletRef.current) {
        const flat = flatMapRef.current, L = leafletRef.current;
        flatRouteLayers.current.forEach(layer => layer.remove()); flatRouteLayers.current = [];
        const points = result.geometry.coordinates.map((c: number[]) => [c[1], c[0]]);
        const line = L.polyline(points, { color: '#0b9387', weight: 5 }).addTo(flat);
        const dot = (coord: Coordinates, color: string) => L.circleMarker([coord[1],coord[0]], { radius: 7, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(flat);
        flatRouteLayers.current = [line, dot(a.coordinates, '#0b9387'), dot(b.coordinates, '#f0a65a')];
        flat.fitBounds(line.getBounds(), { padding: [45,45], maxZoom: 15 });
      }
      setJourney({ km: result.distance / 1000, minutes: result.duration / 60 });
      setMessage(`From: ${a.label}  ·  To: ${b.label}. Search places to choose a different destination.`);
    } catch (error: any) { setMessage(error.message || 'Could not find a route. Please check your connection.'); }
    finally { setBusy(false); }
  }
  function locate() {
    if (!navigator.geolocation) { setMessage('Location is not available in this browser.'); return; }
    setMessage('Requesting your location…');
    navigator.geolocation.getCurrentPosition(pos => {
      const point: Place = { label: 'My current location', coordinates: [pos.coords.longitude, pos.coords.latitude] };
      clearRoute(); setStart(point.label); setStartPoint(point); setMessage('Your location is ready as the starting point.');
      mapRef.current?.flyTo({ center: point.coordinates, zoom: 15 });
      flatMapRef.current?.setView([point.coordinates[1],point.coordinates[0]],15);
    }, () => setMessage('Location permission was denied or your position is unavailable.'), { enableHighAccuracy: true, timeout: 15000 });
  }
  return <div className={'world-map-experience ' + (compact ? 'world-compact' : '')}>
    {!compact && <div className="world-search"><div className="world-search-head"><div><span className="eyebrow">PLAN YOUR JOURNEY</span><strong>Where would you like to go?</strong></div><button className="location-button" onClick={locate} title="Use your phone or computer location"><Crosshair size={15}/> My location</button></div>
      <div className="world-fields"><label><span>FROM</span><input dir="auto" value={start} onChange={e => { setStart(e.target.value); setStartPoint(null); clearRoute(); }} placeholder="Starting place or address" /></label><label><span>TO</span><input dir="auto" value={destination} onChange={e => { setDestination(e.target.value); setDestinationPoint(null); setPlaces([]); clearRoute(); }} onKeyDown={e => { if (e.key === 'Enter') findRoute(); }} placeholder="City, stop, street, or address" /></label><button className="primary world-find" disabled={busy} onClick={findRoute}><Navigation size={16}/> {busy ? 'Searching…' : 'Find road route'} <ArrowRight size={15}/></button></div>
      <div className="world-search-help"><div className="map-search-actions"><button disabled={busy} onClick={findPlaces}><Globe2 size={14}/> Search places</button><button onClick={() => { pickedRef.current = !pickedRef.current; setPickMode(pickedRef.current); setMessage(pickedRef.current ? 'Tap a point on the map to set your destination.' : 'Map selection cancelled.'); }}><MapPin size={14}/> {pickMode ? 'Cancel map selection' : 'Choose on map'}</button></div><span>Nearby first · worldwide available</span></div>
      {places.length > 0 && <div className="place-results" aria-label="Matching destinations">{places.map((p, i) => <button key={`${p.coordinates.join(',')}-${i}`} onClick={() => choosePlace(p)}><MapPin size={15}/><span dir="auto">{p.label}</span><small>{p.km !== undefined && p.km <= 100 ? 'NEAR UOG' : 'WORLDWIDE'}</small></button>)}</div>}
      {journey && <div className="world-journey"><strong>{journey.km.toFixed(1)} km</strong><span>about {Math.max(1, Math.round(journey.minutes))} min by road</span><small>Estimates depend on map data and are not a university bus timetable.</small></div>}
      {message && <p className="world-message" role="status" dir="auto">{message}</p>}
    </div>}
    <div className="world-map-frame"><div className="world-map-label"><span className="dot"/> WORLD MAP · {flatMap ? '2D' : '3D'}</div><div ref={mapElement} className="world-map-canvas" aria-label="Interactive world map with 3D buildings and bus GPS locations"/>
      {!ready && <div className="world-map-loading"><Globe2 size={24}/><strong>{mapError || 'Loading the world map…'}</strong><small>Map data requires an internet connection.</small></div>}
      <div className="world-map-actions"><button onClick={() => { mapRef.current?.flyTo({ center: CAMPUS.coordinates, zoom: 16, pitch: 0, bearing: 0 }); flatMapRef.current?.setView([CAMPUS.coordinates[1],CAMPUS.coordinates[0]],16); }}><RotateCcw size={14}/> UOG</button><button onClick={() => { mapRef.current?.flyTo({ center: [30, 20], zoom: 1.6, pitch: 0, bearing: 0 }); flatMapRef.current?.setView([20,30],2); }}><Globe2 size={14}/> {flatMap ? 'World' : 'Globe'}</button><button aria-pressed={showRegion} onClick={() => {setShowRegion(!showRegion); if(!showRegion){mapRef.current?.flyTo({center:CAMPUS.coordinates,zoom:7.1,pitch:0}); flatMapRef.current?.setView([CAMPUS.coordinates[1],CAMPUS.coordinates[0]],7);}}}>100 km</button></div>
    </div>
    {flatMap && <p className="world-fallback-note">2D map shown because this device cannot start the 3D view.</p>}<div className="world-map-foot"><span><span className="route-dot"/> Road route <span className="muted-divider">•</span> 🚌 Shared GPS position</span><span>Search: Photon by komoot · Map © OpenStreetMap contributors</span></div>
  </div>;
}
