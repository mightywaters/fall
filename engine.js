/* Fall Less motion engine. Pure logic: no screen, no storage. Feed it samples, it reports events.
   Acceleration is in m/s2 including gravity. Time is in milliseconds. */
(function (root) {
  "use strict";
  var G = 9.80665, DEG = 180 / Math.PI;
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function angle(a, b) { return Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * DEG; }
  function std(v) { if (v.length < 2) return 0; var m = 0, s = 0, i; for (i = 0; i < v.length; i++) m += v[i]; m /= v.length; for (i = 0; i < v.length; i++) s += (v[i] - m) * (v[i] - m); return Math.sqrt(s / v.length); }

  /* Sensitivity settings. impact is in g, lean in degrees. */
  var LEVELS = {
    high:   { impact: 1.7, strong: 2.6, turn: 35, lean: 14 },
    medium: { impact: 1.9, strong: 3.0, turn: 42, lean: 20 },
    low:    { impact: 2.6, strong: 3.6, turn: 50, lean: 28 }
  };

  function Engine(o) {
    o = o || {};
    this.mode = o.mode || "foot";          // foot | wheelchair | walker
    this.place = o.place || "chest";       // chest | chair | pocket
    this.level = LEVELS[o.level] || LEVELS.medium;
    this.flip = !!o.flip;                  // iPhone reports acceleration with the opposite sign
    this.emit = o.onEvent || function () {};
    this.reset();
  }
  Engine.LEVELS = LEVELS;
  Engine.prototype.reset = function () {
    this.h = []; this.g = null; this.slow = null; this.up0 = null; this.cal = null;
    this.t = 0; this.cand = null; this.quietUntil = 0;
    this.steps = 0; this.lastStep = 0; this.stepGaps = []; this.stepPeaks = []; this.sy = 0; this.sPeak = null; this.bins = [];
    this.lean = 0; this.dirLR = 0; this.dirFB = 0; this.leanSince = 0; this.leanOn = false; this.drift = null; this.driftSince = 0; this.driftOn = false; this.tipSince = 0;
    this.resting = ""; this.upright = null; this.restSince = 0; this.flat = 0; this.lastFlat = 0; this.topLean = 0; this.moved = 0; this.near20 = 0; this.crossed = 0; this.comeback = false; this.backSince = 0;
    this.sway = 0; this.jolts = 0; this.lastJolt = 0; this.lastStumble = 0; this.stumble = null; this.leans = 0; this.maxLean = 0; this.n = 0;
  };
  /* Learn what upright looks like. Call when the phone is in place. */
  Engine.prototype.calibrate = function (ms) {
    this.resting = ""; this.comeback = false;
    this.cal = { until: this.t + (ms || 2500), ms: ms || 2500, sum: [0, 0, 0], n: 0, mags: [] };
    this.leanOn = false; this.driftOn = false; this.drift = null; this.driftSince = 0; this.leanSince = 0; this.tipSince = 0;
  };
  /* Lying down on purpose. Tipping alarms stop, falls still count, and sitting up is timed. */
  Engine.prototype.rest = function () {
    if (!this.upright) return false;
    this.resting = "waiting"; this.restSince = 0; this.upAgain = 0; this.up0 = null; this.cal = null; this.leanOn = false; this.driftOn = false; this.tipSince = 0; this.leanSince = 0; return true;
  };
  Engine.prototype._rest = function (t, dt, u) {
    var a = angle(u, this.upright);
    if (this.resting === "waiting") {
      if (a < 35) { this.restSince = 0; if (!this.upAgain) this.upAgain = t; if (t - this.upAgain > 8000) { this.resting = ""; this.comeback = true; this.backSince = 0; } return; }
      this.upAgain = 0;
      if (!this.restSince) this.restSince = t;
      if (t - this.restSince > 3000) { this.resting = "down"; this.flat = a; this.lastFlat = t; this.emit({ type: "resting", t: t }); }
      return;
    }
    if (a > this.flat - 12) { this.lastFlat = t; this.flat += (a - this.flat) * (dt / (10000 + dt)); }
    if (a < this.flat * .5) { this.resting = ""; this.comeback = true; this.backSince = 0; this.emit({ type: "rise", t: t, speed: Math.round(Math.max(0, this.flat - 12 - a) / Math.max(.1, (t - this.lastFlat) / 1000)) }); }
  };
  /* Cutoffs come from recordings of people lying down and falling: 0.55 seconds from 20 to 58 degrees, and no hit over 1.8 g */
  Engine.prototype._gentle = function () {
    if (this.crossed - this.near20 < 550) return false;
    for (var i = this.h.length - 1; i >= 0 && this.h[i].t > this.near20 - 1000; i--) if (this.h[i].m > 1.8) return false;
    return true;
  };
  /* Still easing backward is usually lying down. Wait until the movement stops before warning about it. */
  Engine.prototype._reclining = function (t) {
    if (this.place !== "chest" || this.direction() !== "back") return false;
    if (this.lean > this.topLean + 2) { this.topLean = this.lean; this.moved = t; }
    return this.lean > 58 || t - this.moved < 1200;
  };
  Engine.prototype.pause = function (ms) { this.quietUntil = this.t + ms; this.cand = null; this.stumble = null; this.tipSince = 0; this.leanSince = 0; };

  Engine.prototype.push = function (t, x, y, z, rx, ry, rz) {
    if (!(isFinite(x) && isFinite(y) && isFinite(z))) return;
    if (this.flip) { x = -x; y = -y; z = -z; }
    var a = [x, y, z], m = len(a) / G;
    var r = Math.sqrt((rx || 0) * (rx || 0) + (ry || 0) * (ry || 0) + (rz || 0) * (rz || 0));
    var dt = this.t ? t - this.t : 16;
    if (dt <= 0) return;
    if (dt > 1000) { this.h = []; this.g = null; this.cand = null; this.stumble = null; this.tipSince = 0; this.leanSince = 0; dt = 16; }
    this.t = t; this.n++;
    if (!this.g) { this.g = a.slice(); this.slow = a.slice(); }
    var k = dt / (400 + dt), ks = dt / (4000 + dt), i;
    for (i = 0; i < 3; i++) { this.g[i] += (a[i] - this.g[i]) * k; this.slow[i] += (a[i] - this.slow[i]) * ks; }
    this.h.push({ t: t, a: a, m: m, r: r });
    while (this.h.length && t - this.h[0].t > 7000) this.h.shift();

    if (this.cal) this._cal(t, a, m);
    this._posture(t, dt);
    if (this.mode !== "wheelchair") this._steps(t, a, dt, m);
    this._impact(t, m);
  };

  Engine.prototype._cal = function (t, a, m) {
    var c = this.cal, i; for (i = 0; i < 3; i++) c.sum[i] += a[i]; c.n++; c.mags.push(m);
    if (t < c.until) return;
    if (std(c.mags) > 0.12) { c.until = t + c.ms; c.sum = [0, 0, 0]; c.n = 0; c.mags = []; this.emit({ type: "holdstill", t: t }); return; }
    this.up0 = unit(c.sum); this.upright = this.up0; this.cal = null;
    /* Work out forward and left from how the phone is worn. Chest: screen faces out. Chair: screen faces the user. */
    var u = this.up0, z = this.place === "chair" ? -1 : 1, f = Math.abs(u[2]) > 0.8 ? [0, 1, 0] : [0, 0, z], d = dot(f, u);
    f = unit([f[0] - d * u[0], f[1] - d * u[1], f[2] - d * u[2]]);
    this.fwd = f; this.left = cross(u, f);
    this.emit({ type: "ready", t: t });
  };

  Engine.prototype._posture = function (t, dt) {
    var u = unit(this.g);
    this.dev = angle(u, this.slow);
    this.sway += (this.dev - this.sway) * (dt / (1500 + dt));
    if (this.resting) { this._rest(t, dt, u); return; }
    if (!this.up0) {
      /* Back in the old position after a rest, and holding it: carry on without being asked */
      if (this.comeback && !this.cal && !this.cand) { if (angle(u, this.upright) < 12) { if (!this.backSince) this.backSince = t; if (t - this.backSince > 3000) { this.up0 = this.upright; this.comeback = false; this.near20 = t; this.emit({ type: "upright", t: t }); } } else this.backSince = 0; }
      return;
    }
    this.lean = angle(u, this.up0);
    if (this.lean < 20) this.near20 = t; if (this.lean < 58) this.crossed = t; if (this.lean > this.maxLean) this.maxLean = this.lean;
    this.dirLR = dot(u, this.left); this.dirFB = -dot(u, this.fwd);       // + right lean, + forward lean
    if (this.cal || t < this.quietUntil || this.cand) return;
    var T = this.level.lean, W = this.mode === "wheelchair";
    /* Far over, hit or no hit. Falls cross this range in a blink. Lying down takes longer, has no thud, and ends on the back. */
    if (this.lean > 58 && (W || this.place === "chest")) {
      if (!this.tipSince) this.tipSince = t;
      var calm = this.place === "chest" && this._gentle(), dir = this.direction(), held = t - this.tipSince;
      if (held > 1500 && calm && dir === "back") { this.tipSince = 0; this.resting = "down"; this.flat = angle(u, this.upright); this.lastFlat = t; this.up0 = null; this.leanOn = false; this.leanSince = 0; this.emit({ type: "laydown", t: t }); return; }
      if (W && held > (calm ? 4500 : 1500)) { this.tipSince = 0; this.pause(6000); this.up0 = null; this.comeback = false; this.leanOn = false; this.emit({ type: "tip", t: t, lean: Math.round(this.lean), dir: dir }); return; }
    }
    else this.tipSince = 0;
    if (!W) return;
    if (this.lean > T) { if (!this.leanSince) { this.leanSince = t; this.topLean = 0; }
      if (!this.leanOn && t - this.leanSince > 1200 && !this._reclining(t)) { this.leanOn = true; this.leans++; this.emit({ type: "lean", t: t, lean: Math.round(this.lean), dir: this.direction() }); } }
    else if (this.lean < T * 0.65) { this.leanSince = 0; if (this.leanOn) { this.leanOn = false; this.emit({ type: "leanend", t: t }); } }
    /* Slow slide: a small shift that stays */
    if (!this.drift) this.drift = this.g.slice();
    var k = dt / (20000 + dt), i; for (i = 0; i < 3; i++) this.drift[i] += (this.g[i] - this.drift[i]) * k;
    if (angle(this.drift, this.up0) > T * 0.5 && this.lean <= T) { if (!this.driftSince) this.driftSince = t;
      if (!this.driftOn && t - this.driftSince > 45000) { this.driftOn = true; this.emit({ type: "slide", t: t, lean: Math.round(this.lean), dir: this.direction() }); } }
    else if (angle(this.drift, this.up0) < T * 0.35) { this.driftSince = 0; this.driftOn = false; }
  };
  Engine.prototype.direction = function () {
    if (this.place === "pocket" || !this.up0) return "";
    return Math.abs(this.dirLR) >= Math.abs(this.dirFB) ? (this.dirLR > 0 ? "right" : "left") : (this.dirFB > 0 ? "forward" : "back");
  };

  Engine.prototype._steps = function (t, a, dt, m) {
    /* Up and down part of the movement, smoothed */
    var v = dot(a, unit(this.slow)) - len(this.slow); this.sy += (v - this.sy) * (dt / (60 + dt));
    if (this.sy > 0.9) { if (!this.sPeak || this.sy > this.sPeak.v) this.sPeak = { v: this.sy, t: t }; }
    else if (this.sPeak && this.sy < 0.2) {
      var p = this.sPeak, gap = p.t - this.lastStep; this.sPeak = null;
      if (gap > 280) { if (gap < 2000) { this.stepGaps.push(gap); if (this.stepGaps.length > 40) this.stepGaps.shift(); this.steps++; } else { this.stepGaps = []; } this.lastStep = p.t; this.stepPeaks.push(p.v); if (this.stepPeaks.length > 30) this.stepPeaks.shift(); }
    }
    /* Possible stumble: one jolt much harder than the steps around it, while walking */
    var b = this.bins; if (!b.length || t - b[b.length - 1].t > 600) { b.push({ t: t, p: m }); if (b.length > 12) b.shift(); } else if (m > b[b.length - 1].p) b[b.length - 1].p = m;
    if (this.stumble) { if (m > this.stumble.p) this.stumble.p = m;
      if (t - this.stumble.t > 3200) { var s = this.stumble; this.stumble = null; if (t > this.quietUntil && s.t - (this.lastFallT || -1e9) > 5000) { this.lastStumble = t; this.emit({ type: "stumble", t: s.t, f: { peak: +s.p.toFixed(2) } }); } } }
    else if (m > 2.8 && b.length >= 5 && this.stepGaps.length >= 3 && t - this.lastStep < 1500 && t - this.lastStumble > 15000 && t > this.quietUntil) {
      var q = b.slice(0, -1).map(function (v) { return v.p - 1; }).sort(function (c, d) { return c - d; })[(b.length - 1) >> 1];
      if (m - 1 > 3.4 * Math.max(q, 0.3)) this.stumble = { t: t, p: m };
    }
  };
  Engine.prototype.cadence = function () { if (this.stepGaps.length < 6 || this.t - this.lastStep > 3000) return 0; var s = this.stepGaps.slice(-16).sort(function (a, b) { return a - b; }); return Math.round(60000 / s[s.length >> 1]); };
  Engine.prototype.unevenness = function () { if (this.stepGaps.length < 10) return 0; var s = this.stepGaps.slice(-30), m = s.reduce(function (a, b) { return a + b; }, 0) / s.length; return Math.round(100 * std(s) / m); };

  Engine.prototype._impact = function (t, m) {
    if (this.cal || t < this.quietUntil) return;
    var c = this.cand;
    if (!c) { if (m >= Math.min(1.7, this.level.impact)) this.cand = { t: t, peak: m }; return; }
    /* Keep the hardest hit. Remember a later one too, so a stride just before a fall cannot hide it. */
    if (m > c.peak && t - c.t < 2000) { c.peak = m; c.t = t; c.next = null; }
    else if (t - c.t > 700 && m >= 1.7 && (!c.next || m > c.next.peak)) c.next = { t: t, peak: m };
    if (t - c.t < 2600) return;
    this.cand = null;
    if (!this._judge(c) && c.next) this.cand = c.next;
  };
  Engine.prototype._win = function (a, b) { return this.h.filter(function (s) { return s.t >= a && s.t <= b; }); };
  function mean(w) { var s = [0, 0, 0]; w.forEach(function (p) { s[0] += p.a[0]; s[1] += p.a[1]; s[2] += p.a[2]; }); return s; }

  Engine.prototype._judge = function (c) {
    var L = this.level, pre = this._win(c.t - 3000, c.t - 1000), fly = this._win(c.t - 1100, c.t + 60), post = this._win(c.t + 1200, c.t + 2600);
    if (pre.length < 10 || post.length < 10) return false;
    var deep = 0, run = 0, part = 0, i;
    for (i = 1; i < fly.length; i++) { var d = fly[i].t - fly[i - 1].t; if (fly[i].m < 0.3) { run += d; if (run > deep) deep = run; } else run = 0; if (fly[i].m < 0.7) part += d; }
    var pu = unit(mean(post)), turn = angle(mean(pre), pu), still = std(post.map(function (s) { return s.m; })), spin = 0;
    fly.forEach(function (s) { if (s.r > spin) spin = s.r; });
    var f = { peak: +c.peak.toFixed(2), turn: Math.round(turn), weightless: Math.round(deep), falling: Math.round(part), still: +still.toFixed(3), spin: Math.round(spin) };
    /* Phone dropped: nothing holding it up, so near-total weightlessness for longer than a supported body gives */
    if (this.mode !== "wheelchair" && deep >= 130 && turn < 8 && spin < 100 && part > 380) return false;   // a jump
    if (deep >= 200 || (deep >= 130 && still < 0.012)) { this.pause(1500); this.lastFallT = c.t; this.up0 = null; this.comeback = false; this.emit({ type: "drop", t: c.t, f: f }); return true; }
    var hard = c.peak >= L.impact, walking = still > (turn >= 60 ? 0.45 : 0.16), fall;
    /* A worn phone turns with the body. Sitting turns a pocket phone too, so a pocket needs more proof. */
    if (this.place === "pocket") fall = !walking && ((hard && turn >= L.turn && part >= 90) || (c.peak >= L.strong && turn >= L.turn) );
    else fall = !walking && ((hard && turn >= L.turn) || (c.peak >= L.strong && part >= 120 && turn >= L.turn * .6));
    if (this.up0 && this.mode === "wheelchair" && this.place !== "pocket") { var off = angle(pu, this.up0); f.off = Math.round(off); fall = (hard && off >= L.turn) || (c.peak >= 1.7 && off >= 55); }
    if (fall) { this.pause(6000); this.lastFallT = c.t; this.up0 = null; this.comeback = false; this.leanOn = false; this.emit({ type: "fall", t: c.t, f: f }); return true; }
    if (c.peak > 1.9 && this.mode === "wheelchair") { this.jolts++; this.lastJolt = c.t; this.emit({ type: "jolt", t: c.t, f: f }); }
    return false;
  };
  root.FallEngine = Engine;
  if (typeof module !== "undefined") module.exports = Engine;
})(typeof window !== "undefined" ? window : globalThis);
