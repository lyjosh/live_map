import { useMemo, useRef } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop, Text as MapText } from 'react-native-svg';

const coast = 'M-120 264 L-35 216 L33 216 54 230 102 227 145 199 176 180 224 172 240 151 268 148 284 130 326 127 341 109 381 106 397 115 431 113 455 129 478 131 491 147 532 150 558 163 587 164 606 179 630 183 656 208 683 220 697 244 700 262 728 288 747 293 751 317 780 336 780 351 749 359 772 383 774 403 788 414 791 434 822 454 832 475 806 494 821 520 855 545 861 571 913 600 905 625 939 660 919 701 951 762 1020 850 H-120Z';
const westPark = 'M-30 245 Q48 213 96 243L167 207 218 183 281 179 306 214 275 248 241 267 225 299 174 302 157 352 115 370 85 349 47 365 -30 398Z';
const park = 'M-25 413L92 401 125 423 313 415 320 480 106 493 65 492 -25 518Z';
const diagonal = 'M452 704 Q480 632 523 579L758 345';
const mainRoads = [
  'M-30 379L341 357 557 349 686 345 777 335',
  'M-30 466L224 448 418 435 659 422 788 413',
  'M-30 570L270 551 499 542 677 523 818 518',
  'M338 165L358 364 372 455 397 644 404 750',
  'M472 143L487 317 498 440 514 564 531 753',
  'M575 169L590 298 607 456 607 537 632 694',
  'M267 169Q232 195 233 273L251 459 270 737',
  'M-20 311L132 296Q216 289 260 270L483 261 689 248',
  'M745 296Q647 380 625 464Q608 518 675 555L721 704',
  'M680 223Q586 319 601 390Q612 437 668 484L754 586 851 697',
  'M-40 624Q109 588 196 603L358 620 510 649 704 643 916 643',
  'M685 688Q703 558 758 482Q765 469 753 453L719 399Q706 378 724 367L778 337 1008 171',
  diagonal,
];
const route = 'M443 469 L436 389 Q435 378 446 377 L515 373 Q526 372 525 361 L519 307 Q518 296 529 295 L573 292 Q585 291 584 283 L582 265 Q581 256 591 255 L620 253 Q628 252 627 243 L624 218';
const sampleRoutes: Record<string, { line: string; x: number; y: number }> = {
  waterfront: { line: route, x: 624, y: 218 },
  home: { line: 'M443 469 L433 330 Q432 322 424 323 L341 329 Q332 329 331 320 L322 208 Q321 199 313 200 L284 202', x: 284, y: 202 },
  work: { line: 'M443 469 L436 389 Q435 378 446 377 L521 372 Q529 371 529 362 L526 348 Q525 340 536 339 L657 333', x: 657, y: 333 },
  park: { line: 'M443 469 L440 448 Q440 438 430 439 L322 447 Q313 447 313 454 L310 465 L167 473', x: 167, y: 473 },
};
const grid = (count: number, step: number, from: number, vertical: boolean, long: number) =>
  Array.from({ length: count }, (_, index) => {
    const offset = from + index * step;
    return vertical ? `M${offset} -130V${long}` : `M-140 ${offset}H${long}`;
  }).join(' ');
const westGrid = grid(46, 23, -130, true, 900) + grid(37, 19, 108, false, 1150);
const eastGrid = grid(39, 22, -60, true, 910) + grid(38, 18, 83, false, 1180);
const areas = [
  [323, 211, 'PACIFIC HEIGHTS'], [483, 181, 'COW HOLLOW'], [275, 332, 'JAPANTOWN'],
  [531, 236, 'NOB HILL'], [659, 323, 'FINANCIAL DISTRICT'], [686, 463, 'SOMA'],
  [340, 518, 'HAIGHT-ASHBURY'], [566, 575, 'MISSION DISTRICT'], [93, 299, 'PRESIDIO'],
  [123, 454, 'GOLDEN GATE PARK'], [413, 569, 'THE CASTRO'],
] as const;
const streets = [
  [346, 367, 'Geary Blvd', -3], [489, 286, 'California St', -4], [190, 552, 'Fulton St', -4],
  [566, 537, 'Market St', -45], [697, 390, 'Howard St', 44], [486, 527, 'Van Ness Ave', 84],
  [345, 433, 'Turk St', -4], [654, 516, 'Folsom St', 47], [312, 274, 'Pine St', -4],
  [360, 470, 'Hayes St', -4], [591, 343, 'O’Farrell St', -4], [286, 565, 'Divisadero St', 84],
] as const;

export type SampleViewport = { x: number; y: number };
type Props = {
  accent: string; light: boolean; zoom: number; tilted: boolean; rotated: boolean;
  position: SampleViewport; setPosition: (position: SampleViewport) => void; destination: { id: string; name: string } | null;
};
export function SampleMap({ accent, light, zoom, tilted, rotated, position, setPosition, destination }: Props) {
  const latest = useRef({ position, setPosition });
  latest.current = { position, setPosition };
  const start = useRef(position);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 8,
    onPanResponderGrant: () => { start.current = latest.current.position; },
    onPanResponderMove: (_, gesture) => latest.current.setPosition({
      x: Math.max(-280, Math.min(280, start.current.x + gesture.dx)),
      y: Math.max(-230, Math.min(230, start.current.y + gesture.dy)),
    }),
  }), []);
  const street = light ? '#bcb9cc' : '#3b3c50';
  const arterial = light ? '#9f9bb2' : '#56566e';
  const parkFill = light ? '#ccdbcc' : '#293e38';
  const landmarks = light ? '#595970' : '#8d8da6';
  const minorText = light ? '#69677e' : '#74768f';
  const scale = 1 + (zoom - 13) * 0.15;
  const sample = destination ? sampleRoutes[destination.id] : null;
  return (
    <View style={{ position: 'absolute', inset: 0 }} {...pan.panHandlers}>
      <Svg width="100%" height="100%" viewBox="0 56 900 630" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <ClipPath id="shore"><Path d={coast} /></ClipPath>
          <ClipPath id="west"><Path d="M-120 75H859L777 341 549 575 520 850H-120Z" /></ClipPath>
          <ClipPath id="east"><Path d="M777 341L549 575 520 850H1110V50Z" /></ClipPath>
          <LinearGradient id="sampleWater" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={light ? '#c8d5ed' : '#202139'} />
            <Stop offset="100%" stopColor={light ? '#aebedc' : '#252842'} />
          </LinearGradient>
        </Defs>
        <Rect x="-1000" y="-1000" width="3000" height="3000" fill="url(#sampleWater)" />
        <G transform={`translate(${position.x} ${position.y}) translate(450 365) rotate(${rotated ? -25 : 0}) scale(${scale} ${tilted ? scale * 0.78 : scale}) translate(-450 -365)`}>
          <Path d={coast} fill={light ? '#e5e2ed' : '#272738'} stroke={light ? '#b7bfd5' : '#34364c'} strokeWidth={4} />
          <Path d="M837 0H1120V216L1040 184 1007 155 970 145 943 118 921 105 916 79 888 74 872 48Z M794 153l34-13 18 14-21 19-29-4Z" fill={light ? '#dce1e7' : '#2a3040'} stroke={street} strokeWidth={2} />
          <Path d={westPark} fill={parkFill} stroke={light ? '#b5c9b5' : '#344b42'} strokeWidth={1.3} />
          <Path d={park} fill={parkFill} stroke={light ? '#b5c9b5' : '#344b42'} strokeWidth={1.3} />
          <Path d="M330 545l50-10 34 31-21 51-63-5-16-29Z M439 655l33-23 34 7 12 32-22 28-43-8Z M677 268l22 9 11 21-27-1-13-15Z" fill={parkFill} />
          <G clipPath="url(#shore)">
            <G clipPath="url(#west)">
              <Path d={westGrid} transform="rotate(-4 450 365)" stroke={street} strokeWidth={1.35} fill="none" />
            </G>
            <G clipPath="url(#east)">
              <Path d={eastGrid} transform="rotate(43 665 466)" stroke={street} strokeWidth={1.6} fill="none" />
            </G>
            <Path d={westPark} fill={parkFill} opacity={0.75} />
            <Path d={park} fill={parkFill} opacity={0.75} />
            <Path d="M-10 466Q103 411 200 447T309 451 M-20 330Q95 320 141 258T279 218 M17 320L67 258 173 269 240 236" stroke={light ? '#abc0ac' : '#40554a'} strokeWidth={1.65} fill="none" />
          </G>
          {mainRoads.map((road, index) => <Path key={road} d={road} stroke={arterial} opacity={index < 9 ? 0.92 : 0.7} strokeWidth={index === 12 ? 4.25 : 2.7} fill="none" />)}
          <Path d="M794 345 1018 181 M671 226l12-20 8 3-11 21 M706 253l15-23 7 4-14 25 M722 272l20-21 6 5-17 22 M751 307l22-14 3 7-19 16 M800 401l22-7 2 8-24 6" stroke={arterial} strokeWidth={2.3} fill="none" />
          <Path d="M109 115 Q330 38 561 73T863 145 M258 88Q484 55 711 121 M760 518Q921 397 1090 395" stroke={street} strokeDasharray="5 8" strokeWidth={1} opacity={0.5} fill="none" />
          {areas.map(([x, y, label]) => <MapText fontFamily="sans-serif" key={label} x={x} y={y} fill={landmarks} fontSize={11} fontWeight="700" letterSpacing={1.7} textAnchor="middle">{label}</MapText>)}
          {streets.map(([x, y, label, rotation]) => <MapText fontFamily="sans-serif" key={label} x={x} y={y} fill={minorText} fontSize={9} rotation={rotation} originX={x} originY={y}>{label}</MapText>)}
          <MapText fontFamily="sans-serif" x={779} y={154} fill={landmarks} opacity={0.72} fontSize={15} fontStyle="italic" textAnchor="middle" letterSpacing={1}>San Francisco Bay</MapText>
          <MapText fontFamily="sans-serif" x={365} y={390} fill={light ? '#706b87' : '#a6a2bb'} fontSize={19} fontWeight="700" textAnchor="middle">San Francisco</MapText>
          <Circle cx={217} cy={326} r={9} fill={light ? '#acbaab' : '#3f5b4f'} />
          <Path d="M217 320l-4 7h3v3h2v-3h3Z" fill={light ? '#4c6b58' : '#98bb9e'} />
          <Circle cx={667} cy={287} r={8} fill={street} />
          <Path d="M663 285h8m-7 0v5m3-5v5m3-5v5m-8 1h10m-8-7 3-2 3 2" fill="none" stroke={landmarks} strokeWidth={1} />
          {sample && destination && <>
            <Path d={sample.line} stroke={accent} strokeWidth={22} fill="none" opacity={0.14} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={sample.line} stroke={light ? '#6250a5' : '#4d3d7b'} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={sample.line} stroke={accent} strokeWidth={6.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={sample.x} cy={sample.y} r={18} fill={accent} opacity={0.17} />
            <Circle cx={sample.x} cy={sample.y} r={9} fill={accent} stroke={light ? '#fff' : '#20202b'} strokeWidth={3} />
            <MapText fontFamily="sans-serif" x={sample.x + 15} y={sample.y - 8} fill={light ? '#43346a' : '#d2c6f7'} fontSize={10} fontWeight="700">{destination.name}</MapText>
          </>}
          <Circle cx={443} cy={469} r={32} fill={accent} opacity={0.14} />
          <Circle cx={443} cy={469} r={21} fill={accent} stroke={light ? '#fff' : '#e4dbff'} strokeWidth={2.5} />
          <Path d="M443 455l10 23-10-5-10 5Z" fill={light ? '#fff' : '#221638'} />
        </G>
      </Svg>
    </View>
  );
}
