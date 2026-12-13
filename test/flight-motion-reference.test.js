import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../public/css/app.css', import.meta.url), 'utf8');
const map = await readFile(new URL('../public/js/map.js', import.meta.url), 'utf8');
const app = await readFile(new URL('../public/js/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

function keyframes(name) {
  const match = css.match(new RegExp(`@keyframes ${name}\\s*\\{([^}]+(?:\\}[^}]*)?)\\}`, 's'));
  assert.ok(match, `missing ${name}`);
  return match[1];
}

test('plane approach matches the five-second live reference timing and pixel positions', () => {
  assert.match(css, /\.map-flight-track-marker\.is-plane\.is-toward-syria \.map-flight-track-squad \{ animation-name: flightTrackPlaneApproach; \}/);
  const frames = keyframes('flightTrackPlaneApproach');
  assert.match(css, /\.map-flight-track-marker\.is-toward-syria \.map-flight-track-squad \{ animation: flightTrackApproach 5s linear infinite; \}/);
  assert.match(css, /@keyframes flightTrackPlaneApproach \{ 0% \{ transform: translate\(-50%, 150px\); opacity: 0; \} 15% \{ opacity: 1; \} 85% \{ transform: translate\(-50%, 76px\); opacity: 1; \} 100% \{ transform: translate\(-50%, 76px\); opacity: 0; \} \}/);
  assert.match(frames, /0%/);
});

test('plane movement uses an unscaled 200px visual and scales only its formation', () => {
  assert.match(css, /\.map-flight-track-marker\.is-plane \.map-flight-track-visual \{ height: 200px; transform: none; \}/);
  assert.match(css, /\.map-flight-track-formation \{ position: absolute; inset: 0; \}/);
  assert.match(css, /\.map-flight-track-marker\.is-plane \.map-flight-track-formation \{ transform: scale\(calc\(var\(--mks, \.5\) \* 1\.3\)\); transform-origin: top center; \}/);
  assert.match(css, /\.map-flight-track-marker\.is-plane \.map-flight-track-visual \{ height: 200px; transform: none; \}/);
  assert.match(css, /@keyframes flightTrackPlaneTravel \{ 0% \{ transform: translateY\(110px\); opacity: 0; \} 12%, 88% \{ opacity: 1; \} 100% \{ transform: translateY\(-110px\); opacity: 0; \} \}/);
  assert.match(css, /@keyframes flightTrackPlaneEnterFromEast \{ 0% \{ transform: translateX\(150px\); opacity: 0; \} 15% \{ opacity: 1; \} 85% \{ transform: translateX\(76px\); opacity: 1; \} 100% \{ transform: translateX\(76px\); opacity: 0; \} \}/);
});

test('formation preserves exactly three 24px blue aircraft and does not alter route inputs', () => {
  assert.match(map, /const formation = document\.createElement\('span'\); formation\.className = 'map-flight-track-formation';/);
  assert.match(map, /for \(const slot of \[\{ name: 'is-lead', size: 24 \}, \{ name: 'is-left', size: 24 \}, \{ name: 'is-right', size: 24 \}\]\)/);
  assert.match(map, /formation\.append\(airframe\);[\s\S]{0,100}squad\.append\(formation\);/);
  assert.match(map, /const iconColor = aircraft === 'helicopter' \? '' : \(aircraft === 'uav' \? color : '#3b8eff'\);/);
  assert.match(map, /const route = isReferenceRoute[\s\S]{0,160}referenceFlightPath\(alert\.flight_direction, alert\.flight_target\)[\s\S]{0,100}directFlightPath\(alert\.location, alert\.flight_target\)/);
  assert.match(map, /directFlightBearing\(alert\.location, alert\.flight_target\)/);
  assert.match(map, /const heading = isReferenceRoute && Number\.isFinite\(routeBearing\) \? routeBearing : aircraftHeading\(alert, savedBearing\)/);
  assert.match(map, /setRotation\(heading\)/);
});

test('UAV animation declarations and reduced-motion/gesture pause behavior remain intact', () => {
  assert.match(css, /\.map-flight-track-squad \{[^}]*animation: flightTrackTravel 7s linear infinite; \}/);
  assert.match(css, /\.map-flight-track-marker\.is-toward-syria \.map-flight-track-squad \{ animation: flightTrackApproach 5s linear infinite; \}/);
  assert.match(css, /\.map-flight-track-marker\.is-entering-syria \.map-flight-track-squad \{ animation: flightTrackEnterFromEast 5s linear infinite; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.map-flight-track-squad \{ animation: none !important; transform: none; opacity: 1; \} \}/);
  assert.match(css, /\.is-moving \.map-flight-track-squad, \.is-zooming \.map-flight-track-squad \{ animation-play-state: paused !important; \}/);
});

test('entering plane keeps right-to-left travel and faces left; cache versions refresh assets', () => {
  assert.match(css, /\.map-flight-track-marker\.is-plane\.is-entering-syria \.map-flight-track-squad \{ animation-name: flightTrackPlaneApproach; \}/);
  assert.doesNotMatch(css, /is-entering-syria \.map-flight-track-svg \{ transform: rotate\(-135deg\)/);
  assert.match(html, /app\.css\?v=116/);
  assert.match(html, /app\.js\?v=134/);
  assert.match(app, /map\.js\?v=100/);
});

test('plane area uses blue dashed geographic circles without DOM pulses and plane-only trail while UAV remains unscaled', () => {
  assert.match(map, /planeArea = a\.type === 'warplane' \\|\\| \(a\.type === 'air_movement' && a\.aircraft !== 'uav'\)/);
  assert.match(map, /planeArea \? \(a\.type === 'warplane' \? z\.km : Math\.max\(z\.km, PLANE_AREA_MIN_KM\)\) : this\._screenKm/);
  assert.match(map, /if \(a\.is_active && !planeArea\)/);
  assert.match(map, /planeArea: true/);
  assert.match(css, /map-flight-track-marker\.is-plane\.is-toward-syria \.map-flight-track-visual::before/);
  assert.match(css, /height: 135px; border-left: 1\.5px dashed rgba\(59,142,255,\.45\)/);
});

test('owner order 2026-11-25: the direction arrowhead renders on every route, plane routes included', () => {
  assert.match(map, /id: 'ras-flight-direction-arrow'[^;]*filter: \['has', 'arrow'\]/);
});

test('owner order 2026-11-25: destination label comes only from the stored flight_target name', () => {
  assert.match(map, /const targetName = lang === 'en'\s*\? \(alert\.flight_target\?\.name_en \|\| alert\.flight_target\?\.name_ar\)\s*: \(alert\.flight_target\?\.name_ar \|\| alert\.flight_target\?\.name_en\);/);
  assert.match(map, /if \(targetName && !\(isReferenceRoute && alert\.flight_direction === 'leaving_syria'\)\)/);
  assert.match(map, /targetLabel: lang === 'en' \? `To \$\{targetName\}` : `نحو \$\{targetName\}`/);
  assert.match(map, /geometry: \{ type: 'Point', coordinates: route\[route\.length - 1\] \}/);
  assert.match(map, /id: 'ras-flight-target-label'[^;]*'text-field': \['get', 'targetLabel'\]/);
});

test('spec refinement 2026-11-25: dotted projection extends past the stored target, plane routes only', () => {
  assert.match(map, /if \(aircraft !== 'uav' \|\| alert\.aerial_mode === 'toward'\) \{\s*const \[p1, p2\] = route;/);
  assert.match(map, /const ext = Math\.min\(0\.35, Math\.max\(0\.08, len \* 0\.3\)\);/);
  assert.match(map, /id: `projection-\$\{alert\.id\}`,\s*properties: \{ color: routeColor, projection: true, planeRoute: aircraft !== 'uav', illustrative: true, alertId: alert\.id \}/);
  assert.match(map, /'line-opacity': \['case', \['get', 'projection'\], 0\.28,/);
});

test('spec refinement 2026-11-25: alert details carry a data-only heading-to row', () => {
  assert.match(app, /a\.flight_target\?\.name_ar \|\| a\.flight_target\?\.name_en/);
  assert.match(app, /`نحو \$\{a\.flight_target\?\.name_ar \|\| a\.flight_target\?\.name_en\}`/);
  assert.match(app, /!\(a\.flight_route_origin === 'israel_approx_reference' && a\.flight_direction === 'leaving_syria'\)/);
});

test('toward reports (bot contract with رشيد, 2026-11-25): uav/warplane alerts with aerial_mode toward become movement tracks', () => {
  assert.match(map, /a\.aerial_mode === 'toward' && Number\.isFinite\(a\.flight_target\?\.latitude\)/);
  assert.match(map, /const aircraft = alert\.type === 'helicopter' \? 'helicopter' : \(alert\.aircraft === 'uav' \|\| alert\.type === 'uav' \? 'uav' : 'plane'\);/);
  assert.match(map, /FLIGHT_DIRECTIONS\[alert\.flight_direction\]\?\.\[lang\]/);
  assert.match(map, /is-\$\{\(alert\.flight_direction \|\| 'toward'\)\.replace\(\/_\/g, '-'\)\}/);
  assert.match(map, /\(aircraft === 'plane' \|\| aircraft === 'helicopter' \|\| alert\.aerial_mode === 'toward'\) && track\.path\.length >= 2/);
  assert.match(map, /movementTrackIds\.has\(a\.id\) \|\| \(typeOf\(a\.type\)\.marker !== 'orbit'/);
});

test('card reads the bot meta.flightTarget shape as well as top-level flight_target', async () => {
  const img = await readFile(new URL('../server/alert-image.js', import.meta.url), 'utf8');
  assert.match(img, /const ft = alert\.flight_target \|\| alert\.meta\?\.flightTarget;/);
});

test('toward drone renders ONE glyph — the three-airframe formation is plane-only (owner, live alert e2f72273, 2026-11-26)', () => {
  assert.match(map, /else if \(aircraft === 'uav'\) \{/, 'uav track markers take the single-glyph branch');
  assert.match(map, /aircraft === 'uav'\) \{[\s\S]{0,700}map-flight-track-airframe is-lead/, 'the uav branch appends exactly one lead airframe');
  assert.equal((map.match(/for \(const slot of \[\{ name: 'is-lead', size: 24 \}/g) || []).length, 1, 'the formation slot loop exists once, on the plane-only path');
});

test('one calm unified flight rhythm: period derives from path length at a constant ground speed (owner, 2026-11-26)', () => {
  assert.match(map, /flightPeriodMs\(path\) \{/, 'tracks compute their period from the path');
  assert.match(map, /\(km \/ 1\.33\) \* 1000/, 'the shared ground speed is the area-orbit speed (~1.33 km/s)');
  assert.match(map, /track\.periodMs = this\.flightPeriodMs\(track\.path\);/, 'every track — toward and orbit, every type — uses it');
  assert.doesNotMatch(map, /track\.periodMs = isOrbit \? 26000 : 7000;/, 'the fixed 7 s dash is gone');
});

test('approved restoration keeps ordinary warplane OVER centered without changing explicit routes or helicopter motion',()=>{
 const filter=map.slice(map.indexOf('  movementTrackAlerts()'),map.indexOf('  syncMovementTracks()'));
 assert.doesNotMatch(filter,/a\.type === 'warplane'/);
 assert.match(filter,/a\.aerial_mode === 'toward'/);
 assert.match(filter,/a\.type === 'helicopter'/);
 assert.match(map,/a\.type === 'warplane' \? z\.km : Math\.max/);
});
