// The Time Orrery dial, shared by home.html and orrery.html.
// Load after index.js, which provides SVG_NS, pad2 and the tick() clock.

// ── Rings ─────────────────────────────────────────────────────
var MOON_REF = Date.UTC(2000, 0, 6, 18, 14);
var MOON_SYN_MS = 29.53058867 * 86400000;

var RADII = [240, 204, 168, 134, 102, 72, 44];

// Smihula wave: chirp model — frequency linearly interpolated from previous
// cycle (30 yr) to current cycle (25 yr), normalised so one revolution = 25 yr.
// frac(t) = (t/T_p + (1/T_c − 1/T_p)·t²/(2T_c)) / (T_c·(1/T_p + 1/T_c)/2)
var SMIHULA_START = Date.UTC(2015, 0, 1);
var SMIHULA_T_PREV = 30;   // previous cycle length (years)
var SMIHULA_T_CURR = 25;   // current cycle length (years)
var SMIHULA_DEN = SMIHULA_T_CURR * (1/SMIHULA_T_PREV + 1/SMIHULA_T_CURR) / 2;
function smihulaCycleFrac(now) {
  var t = (now - SMIHULA_START) / (365.25 * 86400000);
  if (t < 0 || t > SMIHULA_T_CURR) {   // other cycles: follow the global chirp below
    var phase = smihulaGlobalPhase(2015 + t);
    return phase - Math.floor(phase);
  }
  var num = t / SMIHULA_T_PREV
          + (1/SMIHULA_T_CURR - 1/SMIHULA_T_PREV) * t * t / (2 * SMIHULA_T_CURR);
  return Math.max(0, Math.min(1, num / SMIHULA_DEN));
}

// Global Smihula phase — linear chirp anchored at cycle midpoints:
// ω(2000)=1/30, ω(2027.5)=1/25; capped at ω_min=1/100 for deep history.
// Φ(t) = cycles accumulated since 2015 (negative = past, positive = future).
var SM_K       = (1/SMIHULA_T_CURR - 1/SMIHULA_T_PREV) / 27.5;
var SM_W0      = 1 / SMIHULA_T_PREV;
var SM_WMIN    = 1 / 100;
var SM_TCROSS  = 2000 + (SM_WMIN - SM_W0) / SM_K;
var SM_PHICROSS = SM_W0*(2015 - SM_TCROSS) + SM_K/2*(225 - (SM_TCROSS-2000)*(SM_TCROSS-2000));
function smihulaGlobalPhase(t) {
  var d = t - 2000;
  if (t >= 2015)      return SM_W0*(t-2015) + SM_K/2*(d*d - 225);
  if (t >= SM_TCROSS) return -(SM_W0*(2015-t) + SM_K/2*(225 - d*d));
  return -(SM_WMIN*(SM_TCROSS-t) + SM_PHICROSS);
}

// Length in years of the Smihula cycle around year t: the inverse of ω(t).
function smihulaCycleYears(t) {
  return 1 / Math.max(SM_WMIN, SM_W0 + SM_K * (t - 2000));
}

// Inverse of smihulaGlobalPhase: the year at which a given phase is reached.
function smihulaYearAt(phase) {
  var lo = -10000, hi = 10000;
  for (var i = 0; i < 60; i++) {
    var mid = (lo + hi) / 2;
    if (smihulaGlobalPhase(mid) < phase) lo = mid; else hi = mid;
  }
  return hi;
}

function moonPhaseName(frac) {
  var P = [[0.037,'New'],[0.213,'Waxing crescent'],[0.287,'First quarter'],
    [0.463,'Waxing gibbous'],[0.537,'Full'],[0.713,'Waning gibbous'],
    [0.787,'Last quarter'],[0.963,'Waning crescent'],[1.001,'New']];
  return P.find(function(x){ return frac <= x[0]; })[1];
}

// Years count as in Date: 0 is 1 BC, -1 is 2 BC. The Date constructor reads 0-99 as
// 1900-1999, so early years have to be set afterwards.
function makeDate(year, month, day) {
  var d = new Date(2000, month, day);
  d.setFullYear(year, month, day);
  return d;
}
function yearName(y) { return y < 1 ? (1 - y) + ' BC' : y < 1000 ? 'AD ' + y : '' + y; }
function yearRange(a, b) {
  if (a === b) return yearName(a);
  if (b < 1) return (1 - a) + ' – ' + yearName(b);
  return yearName(a) + ' – ' + (a < 1 ? yearName(b) : b);
}

function getRingData(now) {
  var sec = now.getSeconds() + now.getMilliseconds() / 1000;
  var dayFrac = (now.getHours() + now.getMinutes() / 60 + sec / 3600) / 24;
  var moonFrac = (((now - MOON_REF) % MOON_SYN_MS) + MOON_SYN_MS) % MOON_SYN_MS / MOON_SYN_MS;
  var y0 = makeDate(now.getFullYear(), 0, 1);
  var y1 = makeDate(now.getFullYear() + 1, 0, 1);
  var yearFrac = (now - y0) / (y1 - y0);
  var yr = now.getFullYear() + yearFrac;
  var inCentury = ((yr % 100) + 100) % 100, inDecade = ((yr % 10) + 10) % 10, decade = Math.floor(yr / 10) * 10;
  // Rounded to whole days, so daylight saving cannot shift them
  var dayOfYear  = Math.round((makeDate(now.getFullYear(), now.getMonth(), now.getDate()) - y0) / 86400000) + 1;
  var daysInYear = Math.round((y1 - y0) / 86400000);
  var smYear  = 2015 + (now - SMIHULA_START) / (365.25 * 86400000);
  var smCycle = Math.floor(smihulaGlobalPhase(smYear) + 1e-9);
  var smStart = smihulaYearAt(smCycle), smLength = smihulaYearAt(smCycle + 1) - smStart;
  return [
    { frac: smihulaCycleFrac(now), name: 'Smihula wave',
      value: 'year ' + Math.max(0, smYear - smStart).toFixed(1) + ' / ' + Math.round(smLength), note: 'wave of innovation, since ' + yearName(Math.round(smStart)) },
    { frac: inCentury / 100, name: 'Century',
      value: 'year ' + Math.floor(inCentury) + ' / 100', note: Math.floor(inCentury) + '% of the century' },
    { frac: inDecade / 10, name: 'Decade',
      value: 'year ' + Math.floor(inDecade) + ' / 10', note: decade < 1000 ? yearRange(decade, decade + 9) : 'the ' + decade + 's' },
    { frac: yearFrac, name: 'Solar',
      value: 'day ' + dayOfYear + ' / ' + daysInYear, note: Math.floor(yearFrac * 100) + '% of ' + yearName(now.getFullYear()) },
    // Half a cycle ahead, so the planet and its wave peak at full moon
    { frac: (moonFrac + 0.5) % 1, name: 'Lunar',
      value: moonPhaseName(moonFrac) + (/^(New|Full)$/.test(moonPhaseName(moonFrac)) ? ' moon' : ''),
      note: Math.round((1 - Math.cos(2 * Math.PI * moonFrac)) * 50) + '% lit, day ' + (moonFrac * MOON_SYN_MS / 86400000).toFixed(1) },
    { frac: dayFrac, name: 'Day',
      value: pad2(now.getHours()) + ':' + pad2(now.getMinutes()), note: Math.floor(dayFrac * 100) + '% of the day' },
    { frac: sec / 60, name: 'Heartbeat',
      value: pad2(now.getSeconds()) + '″ / 60', note: 'seconds in this minute' },
  ];
}

// Place a readout diagonally off the point (px, py), kept within a W by H box so it
// can never widen the page. Returns where a leader line from the point should end.
function placeHud(hud, W, H, px, py, toRight, toBottom) {
  // Measure from the corner: new text at the old position could reach past the page
  // edge for a moment, and phones then widen the whole page
  hud.style.transform = '';
  var w = hud.offsetWidth, h = hud.offsetHeight, gap = 24, inset = 8;
  var left = toRight ? px + gap : px - gap - w;
  var top  = toBottom ? py + gap : py - gap - h;
  left = Math.max(inset, Math.min(W - w - inset, left));
  if (top < 0) top = py + gap;
  if (top + h > H) top = py - gap - h;
  hud.style.transform = 'translate(' + left.toFixed(1) + 'px,' + top.toFixed(1) + 'px)';
  return { x: Math.max(left, Math.min(left + w, px)), y: Math.max(top, Math.min(top + h, py)) };
}

function makeRings(containerId, palette, size) {
  var isCosmos = palette === 'cosmos';
  var stroke     = isCosmos ? '#c8a35d' : '#1c1610';
  var markerFill = isCosmos ? '#f5d78f' : '#1c1610';
  var ringOpacity  = isCosmos ? 0.32 : 0.22;
  var trailOpacity = isCosmos ? 0.7  : 0.55;

  var svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '-270 -270 540 540');
  svg.style.maxWidth = '100%';
  svg.setAttribute('height', size);
  svg.style.display = 'block';

  var rings = RADII.map(function(r) {
    var g = document.createElementNS(SVG_NS, 'g');

    var circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', 0); circle.setAttribute('cy', 0); circle.setAttribute('r', r);
    circle.setAttribute('fill', 'none'); circle.setAttribute('stroke', stroke);
    circle.setAttribute('stroke-width', '0.75'); circle.setAttribute('opacity', ringOpacity);

    var tick = document.createElementNS(SVG_NS, 'line');
    tick.setAttribute('x1', 0); tick.setAttribute('y1', -(r+2));
    tick.setAttribute('x2', 0); tick.setAttribute('y2', -(r-2));
    tick.setAttribute('stroke', stroke); tick.setAttribute('stroke-width', '0.75');
    tick.setAttribute('opacity', ringOpacity * 1.8);

    var trail = document.createElementNS(SVG_NS, 'path');
    trail.setAttribute('fill', 'none'); trail.setAttribute('stroke', stroke);
    trail.setAttribute('stroke-width', (0.75 * 1.6).toFixed(2));
    trail.setAttribute('stroke-linecap', 'round'); trail.setAttribute('opacity', trailOpacity);
    if (isCosmos) trail.style.filter = 'drop-shadow(0 0 3px ' + markerFill + ')';

    var marker = document.createElementNS(SVG_NS, 'circle');
    marker.setAttribute('r', 4); marker.setAttribute('fill', markerFill);
    if (isCosmos) marker.style.filter = 'drop-shadow(0 0 5px ' + markerFill + ')';

    // Planet = the visible marker plus a larger, invisible target to click
    var hit = document.createElementNS(SVG_NS, 'circle');
    hit.setAttribute('class', 'planet-hit');
    hit.setAttribute('r', 13); hit.setAttribute('fill', 'transparent');
    var planet = document.createElementNS(SVG_NS, 'g');
    planet.setAttribute('class', 'planet');
    planet.setAttribute('role', 'button'); planet.setAttribute('tabindex', 0);
    planet.appendChild(hit); planet.appendChild(marker);

    g.appendChild(circle); g.appendChild(tick); g.appendChild(trail);
    svg.appendChild(g);
    return { trail: trail, marker: marker, planet: planet, r: r, x: 0, y: 0 };
  });

  // Leader line, then planets on top of every ring so none blocks another's clicks
  var leader = document.createElementNS(SVG_NS, 'line');
  leader.setAttribute('stroke', markerFill); leader.setAttribute('stroke-width', '0.75');
  leader.setAttribute('visibility', 'hidden');
  svg.appendChild(leader);
  rings.forEach(function(ring) { svg.appendChild(ring.planet); });

  var center = document.createElementNS(SVG_NS, 'circle');
  center.setAttribute('cx', 0); center.setAttribute('cy', 0);
  center.setAttribute('r', 1.6); center.setAttribute('fill', markerFill); center.setAttribute('opacity', 0.9);
  var anim = document.createElementNS(SVG_NS, 'animate');
  anim.setAttribute('attributeName', 'r'); anim.setAttribute('values', '1.6;2.6;1.6');
  anim.setAttribute('dur', '1.6s'); anim.setAttribute('repeatCount', 'indefinite');
  center.appendChild(anim); svg.appendChild(center);

  var container = document.getElementById(containerId);
  container.appendChild(svg);

  // ── Readout ──
  var hud = document.createElement('div');
  hud.className = 'dial-hud'; hud.hidden = true;
  var hudName = document.createElement('div'), hudValue = document.createElement('div'), hudNote = document.createElement('div');
  hudName.className = 'dial-hud-name'; hudValue.className = 'dial-hud-value'; hudNote.className = 'dial-hud-note';
  hud.append(hudName, hudValue, hudNote);
  container.appendChild(hud);

  var selected = -1, data = [];

  function drawHud() {
    rings.forEach(function(ring, i) {
      ring.marker.setAttribute('r', i === selected ? 6 : 4);
      ring.planet.setAttribute('aria-pressed', i === selected);
      ring.planet.setAttribute('aria-label', data[i].name + ': ' + data[i].value + ', ' + data[i].note);
    });
    // Sizes are in px; k converts from SVG units. Read them before the text changes, so
    // that the page is never laid out with new text at the old position (see placeHud).
    var W = container.clientWidth, H = container.clientHeight, k = Math.min(W, H) / 540;

    hud.hidden = selected < 0;
    leader.setAttribute('visibility', selected < 0 ? 'hidden' : 'visible');
    if (selected < 0) return;

    var ring = rings[selected];
    hudName.textContent  = data[selected].name;
    hudValue.textContent = data[selected].value;
    hudNote.textContent  = data[selected].note;

    var end = placeHud(hud, W, H, W / 2 + ring.x * k, H / 2 + ring.y * k, ring.x >= 0, ring.y >= 0);
    leader.setAttribute('x1', ring.x.toFixed(2)); leader.setAttribute('y1', ring.y.toFixed(2));
    leader.setAttribute('x2', ((end.x - W / 2) / k).toFixed(2)); leader.setAttribute('y2', ((end.y - H / 2) / k).toFixed(2));
  }

  function select(i) { selected = i === selected ? -1 : i; drawHud(); if (update.onselect) update.onselect(); }

  // Click a planet to open it; click it again, or empty space, to close
  svg.addEventListener('click', function(e) {
    var i = rings.findIndex(function(ring) { return ring.planet.contains(e.target); });
    select(i < 0 ? selected : i);
  });
  rings.forEach(function(ring, i) {
    ring.planet.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); }
    });
  });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && selected >= 0) select(selected);
  });
  window.addEventListener('resize', function() { if (selected >= 0) drawHud(); });

  function update(now) {
    data = getRingData(now);
    rings.forEach(function(ring, i) {
      var frac = data[i].frac;
      var angle = frac * Math.PI * 2 - Math.PI / 2;
      var mx = ring.r * Math.cos(angle);
      var my = ring.r * Math.sin(angle);
      ring.x = mx; ring.y = my;
      ring.planet.setAttribute('transform', 'translate(' + mx.toFixed(2) + ' ' + my.toFixed(2) + ')');
      if (frac < 0.001) {
        ring.trail.setAttribute('d', '');
      } else {
        var large = frac > 0.5 ? 1 : 0;
        ring.trail.setAttribute('d',
          'M 0 ' + (-ring.r) + ' A ' + ring.r + ' ' + ring.r + ' 0 ' + large + ' 1 ' +
          mx.toFixed(2) + ' ' + my.toFixed(2));
      }
    });
    drawHud();
  }
  // Lets a page react to the clicked planet (index into RADII, -1 for none)
  update.selected = function() { return selected; };
  update.clear = function() { if (selected >= 0) select(selected); };
  update.onselect = null;
  return update;
}
