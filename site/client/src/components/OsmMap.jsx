// OpenStreetMap map (Leaflet): pharmacy pins, "you are here", popups built from text (never HTML from the data).
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
const PIN = { radius: 8, color: '#ffffff', weight: 2, fillColor: '#C23E73', fillOpacity: 1 };
const PIN_ON = { ...PIN, radius: 11, fillColor: '#86396E' };

function popup(p, t) {
  const box = document.createElement('div'); box.style.minWidth = '180px';
  const line = (txt, style) => { const d = document.createElement('div'); d.textContent = txt; if (style) d.style.cssText = style; box.appendChild(d); };
  line(p.name || t('unnamed'), 'font-weight:700;color:#5E2650;margin-bottom:2px');
  if (p.address) line(p.address, 'color:#6E5A68;font-size:12px');
  if (p.open24) line('● ' + t('open24'), 'color:#0B7A55;font-size:12px;font-weight:600');
  else if (p.hours) line(t('hoursLbl') + ' ' + p.hours, 'font-size:12px');
  if (p.phone) { const a = document.createElement('a'); a.href = 'tel:' + p.phone.replace(/[^\d+]/g, ''); a.textContent = '☎ ' + p.phone; a.style.cssText = 'display:block;font-size:12px;margin-top:2px'; box.appendChild(a); }
  const dir = document.createElement('a'); dir.href = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`; dir.target = '_blank'; dir.rel = 'noopener noreferrer';
  dir.textContent = t('directions') + ' ↗'; dir.style.cssText = 'display:inline-block;margin-top:6px;font-weight:700;color:#C23E73'; box.appendChild(dir);
  return box;
}

export default function OsmMap({ center, me, pharmacies, selected, onSelect, t, label }) {
  const el = useRef(null), map = useRef(null), layer = useRef(null), markers = useRef(new Map());

  useEffect(() => {
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], 14);
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIB }).addTo(m);
    layer.current = L.layerGroup().addTo(m); map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // pins + "you are here"; zoom to show the nearest pharmacies
  useEffect(() => {
    const m = map.current; if (!m) return;
    layer.current.clearLayers(); markers.current.clear();
    const pts = [[center.lat, center.lng]];
    if (me) L.circleMarker([me.lat, me.lng], { radius: 9, color: '#86396E', weight: 3, fillColor: '#EEE280', fillOpacity: 1 }).bindTooltip(t('youAreHere')).addTo(layer.current);
    for (const p of pharmacies) {
      const mk = L.circleMarker([p.lat, p.lng], PIN).bindPopup(() => popup(p, t)).on('click', () => onSelect?.(p.id)).addTo(layer.current);
      mk.options.title = p.name; markers.current.set(p.id, mk);
    }
    pharmacies.slice(0, 8).forEach((p) => pts.push([p.lat, p.lng]));
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 16 }); else m.setView(pts[0], 14);
  }, [center.lat, center.lng, me, pharmacies]); // eslint-disable-line react-hooks/exhaustive-deps

  // highlight the pharmacy chosen in the list
  useEffect(() => {
    for (const [id, mk] of markers.current) mk.setStyle(id === selected ? PIN_ON : PIN);
    const mk = markers.current.get(selected);
    if (mk) { map.current.flyTo(mk.getLatLng(), Math.max(map.current.getZoom(), 16), { duration: 0.6 }); mk.openPopup(); }
  }, [selected]);

  return <div ref={el} className="h-[55vh] min-h-80 w-full rounded-xl border border-line z-0" role="region" aria-label={label} />;
}