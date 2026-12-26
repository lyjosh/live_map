import { useEffect, useRef } from 'react';
import { Camera, GeoJSONSource, Layer, Map, type CameraRef } from '@maplibre/maplibre-react-native';
import { StyleSheet } from 'react-native';
import { defaultCenter, type LiveMapProps } from './mapTypes';

export function LiveMap({ center, line, bearing, pitch, zoom, follow, recenter, color, styleUrl, onMove, onError }: LiveMapProps) {
  const camera = useRef<CameraRef>(null);
  useEffect(() => {
    if (follow && center) camera.current?.easeTo({
      center: [center.longitude, center.latitude], bearing, pitch, duration: 400,
    });
  }, [center, bearing, pitch, follow, recenter]);
  useEffect(() => { camera.current?.zoomTo(zoom, { duration: 220 }); }, [zoom]);
  useEffect(() => {
    if (!follow || !center) camera.current?.setStop({ pitch, bearing, duration: 240 }).catch(() => undefined);
  }, [pitch, bearing, follow, center]);
  useEffect(() => {
    if (follow || line.length < 2) return;
    const xs = line.map((point) => point.longitude);
    const ys = line.map((point) => point.latitude);
    camera.current?.fitBounds([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], {
      padding: { top: 120, left: 58, bottom: 100, right: 58 }, duration: 360,
    });
  }, [line, follow]);
  return <Map mapStyle={styleUrl} style={StyleSheet.absoluteFill} androidView="texture" logo={false} compass={false}
    onDidFailLoadingMap={() => onError(true)} onDidFinishLoadingMap={() => onError(false)}
    onTouchStart={onMove}>
    <Camera ref={camera} initialViewState={{ center: defaultCenter, zoom }} />
    {line.length > 1 && <GeoJSONSource id="route" data={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.map((point) => [point.longitude, point.latitude]) } }}>
      <Layer id="route-outline" type="line" paint={{ 'line-color': '#453569', 'line-width': 10 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
      <Layer id="route-line" type="line" paint={{ 'line-color': color, 'line-width': 6 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
    </GeoJSONSource>}
    {center && <GeoJSONSource id="position" data={{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [center.longitude, center.latitude] } }}>
      <Layer id="position-puck" type="circle" paint={{ 'circle-color': color, 'circle-radius': 9, 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' }} />
    </GeoJSONSource>}
  </Map>;
}
