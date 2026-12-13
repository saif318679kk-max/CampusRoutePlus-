'use client';
import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Square } from 'lucide-react';

export default function GpsShare({ busId }: { busId: string }) {
  const watch = useRef<number | null>(null);
  const lastSent = useRef(0);
  const sending = useRef(false);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState('');
  function stop() {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null; setActive(false);
  }
  useEffect(() => () => { if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); watch.current = null; }, [busId]);
  useEffect(() => { setActive(false); setMessage(''); lastSent.current = 0; }, [busId]);
  function start() {
    if (!navigator.geolocation) { setMessage('GPS is unavailable in this browser.'); return; }
    setMessage('Allow location access to start sharing this phone’s GPS.'); setActive(true);
    watch.current = navigator.geolocation.watchPosition(async position => {
      if (sending.current || Date.now() - lastSent.current < 10000) return;
      sending.current = true;
      try {
        const res = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'location', id: busId, latitude: position.coords.latitude, longitude: position.coords.longitude }) });
        const data: any = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not share the position.');
        lastSent.current = Date.now(); setMessage('Sharing this phone’s GPS. Keep this page open during the journey.');
      } catch (error: any) { setMessage(error.message || 'Could not share the position.'); }
      finally { sending.current = false; }
    }, error => { setMessage(error.code === 1 ? 'Location access was denied. Enable it in your browser settings.' : 'GPS is unavailable. Check location settings and try again.'); stop(); }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
  }
  return <div className="gps-share"><div><strong>Share this bus’s GPS</strong><p>From the phone travelling on this bus, allow location access. Anyone with access to the app can see the position.</p></div><button className={active ? 'outline' : 'primary'} onClick={active ? stop : start}>{active ? <Square size={15}/> : <LocateFixed size={16}/>} {active ? 'Stop sharing' : 'Start sharing GPS'}</button>{message && <small role="status">{message}</small>}<small>Sharing stops when you leave this screen or close the browser; last positions become marked as old.</small></div>;
}
