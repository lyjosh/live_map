import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { defaultCenter, type LiveMapProps } from './mapTypes';

export function LiveMap(props: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<maplibregl.Map | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const { center, line, bearing, pitch, zoom, follow, recenter, color, styleUrl } = props;
  const draw = (map: maplibregl.Map) => {
    const current = latest.current;
    const route = { type: 'FeatureCollection' as const, features: current.line.length < 2 ? [] : [{
      type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: current.line.map((point) => [point.longitude, point.latitude]) },
    }] };
    const position = { type: 'FeatureCollection' as const, features: current.center ? [{
      type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [current.center.longitude, current.center.latitude] },
    }] : [] };
    if (map.getSource('route')) {
      (map.getSource('route') as GeoJSONSource).setData(route);
      (map.getSource('position') as GeoJSONSource).setData(position);
      map.setPaintProperty('route-line', 'line-color', current.color);
      map.setPaintProperty('position-puck', 'circle-color', current.color);
      return;
    }
    map.addSource('route', { type: 'geojson', data: route });
    map.addSource('position', { type: 'geojson', data: position });
    map.addLayer({ id: 'route-outline', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#453569', 'line-width': 10 } });
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': current.color, 'line-width': 6 } });
    map.addLayer({ id: 'position-puck', type: 'circle', source: 'position', paint: { 'circle-color': current.color, 'circle-radius': 9, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  };
  useEffect(() => {
    if (!container.current) return;
    const current = latest.current;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: container.current, style: current.styleUrl, attributionControl: { compact: true },
        center: current.center ? [current.center.longitude, current.center.latitude] : defaultCenter,
        bearing: current.bearing, pitch: current.pitch, zoom: current.zoom,
      });
    } catch {
      current.onError(true);
      return;
    }
    instance.current = map;
    map.on('dragstart', () => latest.current.onMove());
    map.on('error', () => { if (!map.isStyleLoaded()) latest.current.onError(true); });
    map.on('style.load', () => { latest.current.onError(false); draw(map); });
    const resize = new ResizeObserver(() => map.resize());
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      map.remove();
      instance.current = null;
    };
  }, [styleUrl]);
  useEffect(() => {
    const map = instance.current;
    if (!map) return;
    if (map.isStyleLoaded()) draw(map);
    if (follow && center) map.easeTo({ center: [center.longitude, center.latitude], bearing, pitch, duration: 350 });
  }, [center, line, color, follow, bearing, pitch, recenter]);
  useEffect(() => { instance.current?.easeTo({ zoom, duration: 220 }); }, [zoom]);
  useEffect(() => { instance.current?.easeTo({ bearing, pitch, duration: 240 }); }, [bearing, pitch]);
  useEffect(() => {
    const map = instance.current;
    if (!map || follow || line.length < 2) return;
    const bounds = new maplibregl.LngLatBounds();
    line.forEach((point) => bounds.extend([point.longitude, point.latitude]));
    map.fitBounds(bounds, { padding: { top: 120, left: 58, bottom: 100, right: 58 }, maxZoom: 17, duration: 380 });
  }, [line, follow]);
  return <div ref={container} style={{ position: 'absolute', inset: 0 }} aria-label="Interactive street map" />;
}
