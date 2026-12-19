/* FALL app: screens, alarm, log, and storage. Motion maths lives in engine.js. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || "") && navigator.maxTouchPoints > 1);
  var K = "#0b0c0a", Y = "#effb6c", G = "#a5e8aa";

  /* ---------- Saved data ---------- */
  var KEY = "fall.v1", DEF = { agreed: false, mode: "", place: "chest", level: "medium", contact: "", phone: "", loc: false, voice: true, belt: true, coach: 60, full: false, count: 30 };
  var db = { set: Object.assign({}, DEF), events: [], sessions: [] };
  try { var raw = JSON.parse(localStorage.getItem(KEY)); if (raw) db = { set: Object.assign({}, DEF, raw.set), events: raw.events || [], sessions: raw.sessions || [] }; } catch (e) {}
  var S = db.set;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { toast("Storage is full", "Export your data in Settings, then delete old recordings."); return false; } }
  var idb = null;
  function store() {
    return idb || (idb = new Promise(function (ok, no) {
      var r = indexedDB.open("fall", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("clips", { keyPath: "id" }); r.result.createObjectStore("minutes", { keyPath: "t" }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { idb = null; no(r.error); };
    }));
  }
  function put(s, v) { return store().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction(s, "readwrite"); t.objectStore(s).put(v); t.oncomplete = ok; t.onerror = t.onabort = function () { no(t.error); }; }); }).catch(function () { if (!put.told) { put.told = 1; toast("A recording could not be saved", "Your log is fine. Check the free space on your phone."); } }); }
  function all(s) { return store().then(function (d) { return new Promise(function (ok, no) { var r = d.transaction(s).objectStore(s).getAll(); r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }).catch(function () { return []; }); }
  function wipe(s) { return store().then(function (d) { return new Promise(function (ok) { var t = d.transaction(s, "readwrite"); t.objectStore(s).clear(); t.oncomplete = t.onerror = ok; }); }).catch(function () {}); }
  function drop(id) { return store().then(function (d) { d.transaction("clips", "readwrite").objectStore("clips").delete(id); }).catch(function () {}); }

  /* ---------- Shapes ---------- */
  function bar(x, y, r, d, n, fill, flat) {
    var a = 42 * Math.PI / 180, c = Math.cos(a) * r, s = Math.sin(a) * r, m = d / 2, h = m - s, k = h * .55, tx = Math.sin(a) * k, ty = Math.cos(a) * k, q = h * .45;
    return '<path transform="translate(' + x + " " + y + ")" + (flat ? " rotate(-90)" : "") + '" fill="' + (fill || K) + '" d="M' + [-c, s] + "A" + [r, r] + " 0 1 1 " + [c, s] + "C" + [c - tx, s + ty, n, m - q, n, m] + "C" + [n, m + q, c - tx, d - s - ty, c, d - s] + "A" + [r, r] + " 0 1 1 " + [-c, d - s] + "C" + [-c + tx, d - s - ty, -n, m + q, -n, m] + "C" + [-n, m - q, -c + tx, s + ty, -c, s] + 'Z"/>';
  }
  function dot(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || K) + '" ' + (more || "") + "/>"; }
  function ring(x, y, r, w) { return dot(x, y, r, "none", 'stroke="' + K + '" stroke-width="' + w + '"'); }
  function svg(w, h, b, more) { return '<svg aria-hidden="true" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" ' + (more || "") + ">" + b + "</svg>"; }
  function word(U) {
    var s = 104, q = 24, W = 232, g = 26, T = 4 * W + 3 * g, R = 84, f = 46, h = q / 2, a1 = U * .27, a2 = U * .56, cb = U * .6, c2 = cb + U * .13, x = (W - q) / 2, ft = U * .73;
    var F = "M" + R + " 0H" + W + "V" + a1 + "H" + (s + h) + "A" + h + " " + h + " 0 0 0 " + (s + h) + " " + (a1 + q) + "H" + W + "V" + a2 + "H" + (s + f) + "Q" + s + " " + a2 + " " + s + " " + (a2 + f) + "V" + U + "H0V" + R + "Q0 0 " + R + " 0Z";
    var A = "M" + R + " 0H" + (W - R) + "Q" + W + " 0 " + W + " " + R + "V" + U + "H" + (x + q) + "V" + (c2 + h) + "A" + h + " " + h + " 0 0 0 " + x + " " + (c2 + h) + "V" + U + "H0V" + R + "Q0 0 " + R + " 0ZM" + x + " " + U * .1 + "V" + (cb - h) + "A" + h + " " + h + " 0 0 0 " + (x + q) + " " + (cb - h) + "V" + U * .1 + "A" + h + " " + h + " 0 0 0 " + x + " " + U * .1 + "Z";
    var L = "M" + f + " 0H" + s + "V" + (ft - f) + "Q" + s + " " + ft + " " + (s + f) + " " + ft + "H" + W + "V" + U + "H" + R + "Q0 " + U + " 0 " + (U - R) + "V" + f + "Q0 0 " + f + " 0Z";
    return '<svg role="img" aria-label="FALL" width="100%" viewBox="0 0 ' + T + " " + U + '">' + [F, A, L, L].map(function (d, i) { return '<path transform="translate(' + i * (W + g) + ' 0)" fill-rule="evenodd" d="' + d + '"/>'; }).join("") + "</svg>";
  }
  /* Round people who lean the way you lean. Angles in degrees. */
  var SOFT = "rgba(11,12,10,.17)";
  function ln(a, b, c, d, w, f) { return '<path d="M' + a + " " + b + "L" + c + " " + d + '" stroke="' + (f || K) + '" stroke-width="' + w + '" stroke-linecap="round" fill="none"/>'; }
  function pa(d, w, f, more) { return '<path d="' + d + '" stroke="' + (f || K) + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" fill="none" ' + (more || "") + "/>"; }
  function turn(b, a, x, y) { return '<g transform="rotate(' + (+a).toFixed(1) + " " + x + " " + y + ')">' + b + "</g>"; }
  function txt(x, y, t, z, mid) { return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" font-weight="700" fill="' + K + '"' + (mid ? ' text-anchor="middle"' : "") + ">" + t + "</text>"; }
  function wedge(x, y, R, a) { if (Math.abs(a) < 2) return ""; var t = a * Math.PI / 180; return '<path d="M' + x + " " + y + "V" + (y - R) + "A" + R + " " + R + " 0 0 " + (a > 0 ? 1 : 0) + " " + (x + Math.sin(t) * R).toFixed(1) + " " + (y - Math.cos(t) * R).toFixed(1) + 'Z" fill="' + SOFT + '"/>'; }
  function plumb(x, y, y2) { return pa("M" + x + " " + y + "V" + y2, 6, K, 'stroke-dasharray="2 15"'); }
  function seat(x, y, a, k) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')">' + ring(0, -52, 45, 14) + dot(0, -52, 11) + dot(80, -13, 13) + pa("M-52 -158V-84H46L76 -22", 12) + pa("M-12 -96H48L64 -38", 24) + turn(pa("M-14 -150V-100", 46) + dot(-12, -203, 28) + pa("M-8 -150L36 -116", 14), a, -14, -98) + "</g>";
  }
  var FLOOR = ln(20, 303, 320, 303, 8);
  var ART = {
    side: function (a) { return FLOOR + wedge(117, 190, 152, a) + seat(132, 296, a, 1.08) + plumb(117, Math.abs(a) < 12 ? 40 : 190, 26); },
    tilt: function (a) { return FLOOR + wedge(170, 242, 200, a) + plumb(170, Math.abs(a) < 12 ? 28 : 242, 12) + turn(seat(170, 296, 0, 1.04), a, 170, 242); },
    behind: function (a, whole) {
      var x = 158, you = pa("M158 136V200", 66) + dot(x, 74, 31), chair = [-72, 72].map(function (q) { return '<rect x="' + (x + q - 10) + '" y="178" width="20" height="122" rx="10" fill="' + K + '"/>'; }).join("") + ln(94, 238, 222, 238, 11) + ln(122, 240, 122, 276, 9) + ln(194, 240, 194, 276, 9) + dot(122, 287, 13) + dot(194, 287, 13) + '<rect x="112" y="156" width="92" height="76" rx="16" fill="' + K + '" stroke="#c3ee80" stroke-width="7"/>';
      return FLOOR + (whole ? wedge(x, 299, 272, a) + plumb(x, 44, 24) + turn(you + chair, a, a > 0 ? 230 : 86, 299) : wedge(x, 212, 186, a) + plumb(x, 40, 20) + turn(you, a, x, 212) + chair);
    },
    stand: function (a) { var x = 170 - a * 1.4; return FLOOR + wedge(x, 296, 236, a) + plumb(x, Math.abs(a) < 12 ? 62 : 296, 48) + '<g transform="translate(' + x.toFixed(1) + " 296) rotate(" + (+a).toFixed(1) + ') scale(1.04)">' + pa("M0 -84L-17 -10M0 -84L17 -10", 23) + pa("M0 -134V-88", 44) + dot(0, -190, 29) + "</g>"; },
    board: function (a) { return FLOOR + dot(170, 267, 32) + turn(ln(46, 227, 294, 227, 16) + seat(160, 219, a / 2, .92), a, 170, 267); },
    circle: function (p) { return '<ellipse cx="170" cy="274" rx="148" ry="36" fill="' + SOFT + '" stroke="' + K + '" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="' + Math.max(1, Math.min(100, p * 100)).toFixed(0) + ' 200"/>' + seat(150, 280, 0, 1.08); },
    glass: '<svg aria-hidden="true" viewBox="0 60 348 252">' + FLOOR + '<g transform="rotate(27 212 296) translate(166 296)"><path d="M-52 -100L61 -158L42 -14H-42Z" fill="#2f8f5b"/>' + pa("M-62 -196L-46 -10H46L62 -196", 16) + "</g>" + dot(322, 140, 8, "#2f8f5b") + dot(330, 172, 11, "#2f8f5b") + "</svg>",
    dial: function (p, a) { var b = "", i; for (i = 0; i < 15; i++) { var t = (180 - i * 180 / 14) * Math.PI / 180; b += dot((170 + Math.cos(t) * 148).toFixed(1), (232 - Math.sin(t) * 148).toFixed(1), 9 + i * .5, i <= p ? K : "rgba(11,12,10,.16)"); } return b + seat(162, 262, a, .64) + txt(50, 300, "Steady", 26, 1) + txt(284, 300, "Leaning", 26, 1); }
  };
  function fig(b, css, cl) { return '<svg class="' + (cl || "") + '" aria-hidden="true" viewBox="-4 -4 348 320" style="display:block;' + css + '">' + b + "</svg>"; }
  var ICO = {
    fall: svg(64, 44, bar(16, 22, 14, 32, 4, K, 1)), tip: svg(64, 50, '<g transform="rotate(35 32 25)">' + bar(32, 12, 12, 26, 4) + "</g>"), stumble: svg(64, 56, bar(32, 15, 13, 27, 4)),
    drop: svg(64, 44, ring(32, 22, 14, 5)), spasm: svg(64, 44, bar(13, 22, 10, 19, 4, K, 1) + bar(32, 22, 10, 19, 4, K, 1)), dizzy: svg(64, 44, ring(32, 22, 17, 4) + dot(32, 22, 7)), no: svg(64, 44, dot(22, 22, 8) + dot(44, 22, 8))
  };
  var NAME = { fall: "Fall", tip: "Slid or tipped", stumble: "Stumble", drop: "Phone drop", spasm: "Spasm", dizzy: "Dizzy" };
  var ASK = { fall: "A fall?", tip: "Slid or tipped?", stumble: "A stumble?", drop: "Phone drop?" };
  var UNSTEADY = { fall: 1, tip: 1, stumble: 1 };

  /* ---------- Small helpers ---------- */
  var DAY = 864e5, wheel = function () { return S.mode === "wheelchair"; };
  function day0(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function dayAgo(n) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d.getTime(); }
  function clock(t) { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase(); }
  function dayName(t) { var d = day0(t); if (d === dayAgo(0)) return "Today"; if (d === dayAgo(1)) return "Yesterday"; return new Date(t).toLocaleDateString([], d > dayAgo(7) ? { weekday: "long" } : { month: "short", day: "numeric" }); }
  function plural(n, w, m) { return n + " " + (n === 1 ? w : m || w + "s"); }
  function mmss(ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + ("0" + m).slice(-2) : m) + ":" + ("0" + s % 60).slice(-2); }
  function median(v) { v = v.filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; }); return v.length ? v[v.length >> 1] : 0; }
  function real(e) { return e.ok !== false; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function tel(p) { return String(p).replace(/[^\d+]/g, ""); }

  /* ---------- Sound, voice, vibration ---------- */
  var ac = null, siren = null;
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume(); var b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0); } catch (e) {}
    try { if (S.voice && window.speechSynthesis && !unlock.v) { unlock.v = 1; var u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
  }
  function tone(list) {
    if (!ac) return; if (ac.state !== "running") ac.resume();
    var t = ac.currentTime + .02;
    list.forEach(function (n) { [1, 2.01].forEach(function (k, i) { var o = ac.createOscillator(), g = ac.createGain(); o.type = "square"; o.frequency.value = n[0] * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((n[2] || .5) / (i + 1), t + .01); g.gain.setValueAtTime((n[2] || .5) / (i + 1), t + n[1] - .02); g.gain.linearRampToValueAtTime(0, t + n[1]); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + n[1] + .01); }); t += n[1] + (n[3] || 0); });
  }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function say(t) { $("#say").textContent = t; try { if (S.voice && window.speechSynthesis) { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.rate = .95; u.volume = 1; speechSynthesis.speak(u); } } catch (e) {} }
  function sirenOn(words) { sirenOff(); var n = 0, f = function () { if (n % 5 === 4 && S.voice) say(words); else { tone([[880, .22, .6], [1320, .22, .6], [880, .22, .6], [1320, .22, .6], [880, .22, .6], [1320, .22, .6]]); } buzz([500, 120, 500, 120]); n++; }; f(); siren = setInterval(f, 1600); }
  function sirenOff() { if (siren) clearInterval(siren); siren = null; buzz(0); try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }

  /* ---------- Events ---------- */
  function addEvent(o) {
    var e = Object.assign({ id: uid(), t: Date.now(), type: "fall", where: "", note: "", src: "me", ok: true, mode: S.mode, place: live ? S.place : "" }, o);
    db.events.push(e); db.events.sort(function (a, b) { return b.t - a.t; }); save(); if (live) clipLater(e.id); return e;
  }
  function getEvent(id) { return db.events.filter(function (e) { return e.id === id; })[0]; }

  /* ---------- Live sensing ---------- */
  var ride = null, live = null, eng = null, wake = null, N = 24000, ringB = null, gone = 0;
  function clipLater(id) { live.clips.push({ id: id, at: Date.now() + 60000 }); }
  function cut(ms) { /* newest samples from the rolling memory */
    var out = [], i, n = Math.min(live.n, N), end = live.lastT;
    for (i = 0; i < n; i++) { var p = ((live.n - n + i) % N) * 7; if (end - ringB[p] <= ms) { for (var j = 0; j < 7; j++) out.push(ringB[p + j]); } }
    return new Float32Array(out);
  }
  function saveClip(c) { put("clips", { id: c.id, kind: "event", sid: live.id, start: live.zero, mode: live.mode, place: live.place, data: cut(360000) }); }
  function motion(e) {
    if (!live) return;
    var a = e.accelerationIncludingGravity, r = e.rotationRate || {}; if (!a || a.x == null) return;
    var now = performance.now(), t = now - live.perf, p = (live.n % N) * 7, s = IOS ? -1 : 1;
    ringB[p] = t; ringB[p + 1] = a.x * s; ringB[p + 2] = a.y * s; ringB[p + 3] = a.z * s; ringB[p + 4] = r.alpha || 0; ringB[p + 5] = r.beta || 0; ringB[p + 6] = r.gamma || 0;
    live.n++; live.lastT = t; live.last = now; live.lost = false;
    eng.push(t + 1, a.x, a.y, a.z, r.alpha, r.beta, r.gamma);
  }
  function askWake() { try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").then(function (w) { wake = w; if (!live) w.release(); }).catch(function () { if (live) live.nowake = true; }); else if (live && !navigator.wakeLock) live.nowake = true; } catch (e) {} }

  function start(belt) {
    if (live) return go("live");
    unlock();
    var P = window.DeviceMotionEvent && DeviceMotionEvent.requestPermission ? DeviceMotionEvent.requestPermission() : Promise.resolve(window.DeviceMotionEvent ? "granted" : "none");
    P.then(function (a) {
      if (a === "none" || a === "denied") return sheet("<h2>FALL can't sense movement</h2><p style='margin-top:10px'>" + (a === "none" ? "This device or browser has no motion sensor that a web app can use." : "Motion access was not allowed. Close FALL completely, open it again, tap start, and choose Allow.") + "</p>" + btn("close", "OK"));
      ringB = ringB || new Float32Array(N * 7);
      var perf = performance.now();
      live = { id: uid(), zero: Date.now(), perf: perf, last: perf, lastT: 0, n: 0, mode: S.mode, place: S.place, belt: belt, beltAt: belt === false ? Date.now() + 60000 : 0, clips: [], hold: [], bends: [], phase: "place", until: perf + 10000, off: 0, sway: [], lean: [], cad: [], une: [], min: Date.now(), fullAt: 0, s: {} };
      eng = new FallEngine({ mode: S.mode, place: S.place, level: S.level, flip: IOS, onEvent: heard });
      window.addEventListener("devicemotion", motion); askWake();
      live.tick = setInterval(tick, 250); go("live"); say("Put your phone in place."); frame();
    }).catch(function () { sheet("<h2>FALL can't sense movement</h2><p style='margin-top:10px'>Motion sensing needs the app to be opened from its https web address.</p>" + btn("close", "OK")); });
  }
  function setUpright(msg) { if (!eng) return; live.phase = "cal"; live.leanMsg = 0; live.calAt = performance.now(); eng.calibrate(2500); say(msg || "Hold still."); paint(); }
  function stop() {
    if (!live) return; var L = live;
    window.removeEventListener("devicemotion", motion); clearInterval(L.tick); L.clips.forEach(saveClip);
    if (S.full) fullChunk(); minute();
    var ms = Date.now() - L.zero;
    /* Taking the phone off looks like a big lean, so the last seconds do not count */
    var cut0 = performance.now() - 8000, held = L.hold.filter(function (h) { return h[0] < cut0; }).map(function (h) { return h[1]; }), bends = L.bends.filter(function (b) { return b[0] < cut0; }), ways = {}, best = "";
    bends.forEach(function (b) { if (b[1]) { ways[b[1]] = (ways[b[1]] || 0) + 1; if (!best || ways[b[1]] > ways[best]) best = b[1]; } });
    ride = { ms: ms - L.off, far: Math.round(Math.max.apply(null, held.concat(0))), mid: median(held), limit: eng.level.lean, bends: bends.length, way: best, evs: db.events.filter(function (e) { return e.t >= L.zero; }).map(function (e) { return e.id; }) };
    if (ms > 20000) { db.sessions.push({ id: L.id, t: L.zero, ms: ms, off: Math.round(L.off), mode: L.mode, place: L.place, level: S.level, belt: L.belt, steps: eng.steps, leans: bends.length, maxLean: ride.far, jolts: eng.jolts, sway: +median(L.sway).toFixed(2), lean: +median(L.lean).toFixed(1), cad: median(L.cad), une: median(L.une) }); save(); }
    live = null; eng = null; $("#dark").innerHTML = ""; try { if (wake) wake.release(); } catch (e) {} wake = null; go(ms > 20000 && L.mode === "wheelchair" ? "ride" : "home");
  }
  function minute() { if (!live || !eng) return; put("minutes", { t: Date.now(), sid: live.id, mode: live.mode, place: live.place, sway: +(eng.sway || 0).toFixed(2), lean: +(eng.lean || 0).toFixed(1), cadence: eng.cadence(), uneven: eng.unevenness(), steps: eng.steps, jolts: eng.jolts, leans: eng.leans }); }
  function fullChunk() { if (!live || live.n === live.fullAt) return; var n = live.n - live.fullAt; if (n > N) n = N; var o = new Float32Array(n * 7), i, j; for (i = 0; i < n; i++) { var p = ((live.n - n + i) % N) * 7; for (j = 0; j < 7; j++) o[i * 7 + j] = ringB[p + j]; } live.fullAt = live.n; put("clips", { id: live.id + "-" + live.n, kind: "full", sid: live.id, start: live.zero, mode: live.mode, place: live.place, data: o }); }

  function tick() {
    if (!live) return; var now = performance.now(), L = live;
    if (document.hidden) return;
    if (L.phase === "place") { var left = Math.ceil((L.until - now) / 1000); if (left <= 0) { if (!L.n) { L.phase = "none"; say("No motion sensor found."); } else setUpright(wheel() ? "Sit upright and hold still." : "Stand upright and hold still."); } else if (left <= 3 && left !== L.beep) { L.beep = left; tone([[660, .09, .3]]); } }
    if (L.n && now - L.last > 3000 && !L.lost) { L.lost = true; tone([[440, .25, .5, .1], [330, .4, .5]]); say("Motion sensing has stopped."); }
    if (L.beltAt && Date.now() > L.beltAt && !busy()) { L.beltAt = 0; tone([[784, .15, .4, .05], [988, .2, .4]]); buzz([200, 100, 200]); say("Is your seatbelt on?"); sheet("<h2>Is your seatbelt on?</h2>" + btn("belt", "Yes, it's on") + btn("beltlater", "Remind me again", "l")); }
    if (L.phase === "live") {
      if (now - (L.samp || 0) > 2000) { L.samp = now; L.sway.push(eng.sway); L.lean.push(eng.lean); if (eng.up0) L.hold.push([now, eng.lean]); L.cad.push(eng.cadence()); L.une.push(eng.unevenness()); }
      /* A lean can change direction without a pause in between, so keep the words matched to the body */
      if (eng.leanOn) { var d = eng.direction(); if (d === L.dir) L.turned = 0; else if (!L.turned) L.turned = now; else if (now - L.turned > 600) { L.dir = d; L.turned = 0; L.bends.push([now, d]); if (L.leanMsg) { L.leanMsg = now + 6000; leanWarn(); } } }
      if (L.leanMsg && now > L.leanMsg) { L.leanMsg = now + 6000; L.leanN++; if (L.leanN > 6) { L.leanMsg = 0; raise({ type: "tip", f: { lean: Math.round(eng.lean) } }, "", false, true); } else leanWarn(); }
    }
    if (Date.now() - L.min > 60000) { L.min = Date.now(); minute(); if (S.full) fullChunk(); }
    L.clips = L.clips.filter(function (c) { if (Date.now() < c.at) return true; saveClip(c); return false; });
    paint();
  }
  function busy() { return !!($("#alert").innerHTML || $("#sheet").innerHTML); }
  function leanWarn() { var d = live.dir; tone([[988, .16, .6, .05], [740, .24, .6]]); buzz([300, 100, 300]); setTimeout(function () { if (live && live.leanMsg) say(d === "back" ? "Tipping back. Lean forward." : d ? "Leaning " + d + (d === "forward" ? ". Sit back." : ". Sit up straight.") : "Leaning. Sit up straight."); }, 550); }

  function heard(e) {
    if (!live) return;
    if (e.type === "ready") { live.phase = "live"; tone([[660, .1, .35, .03], [990, .16, .35]]); say("Ready. FALL is watching."); return; }
    if (e.type === "holdstill") { if (!live.hs || performance.now() - live.hs > 8000) { live.hs = performance.now(); say("Hold still for a moment."); } return; }
    if (alertOn || live.phase === "place") return;
    if (/^(fall|tip|drop)$/.test(e.type)) { var was = performance.now() - 6000; live.hold = live.hold.filter(function (h) { return h[0] < was; }); live.bends = live.bends.filter(function (b) { return b[0] < was; }); }
    if (e.type === "fall") return raise({ type: "fall", f: e.f }, "That felt like a fall.");
    if (e.type === "tip") return raise({ type: "tip", f: { lean: e.lean, dir: e.dir } }, "It looks like you tipped over.");
    if (e.type === "drop") return softDrop(e);
    if (e.type === "stumble") { addEvent({ type: "stumble", src: "auto", ok: null, f: e.f }); buzz(120); return; }
    if (e.type === "lean") { live.bends.push([performance.now(), e.dir]); live.dir = e.dir; live.leanN = 0; live.leanMsg = performance.now() + 6000; leanWarn(); return; }
    if (e.type === "leanend") { live.leanMsg = 0; return; }
    if (e.type === "slide") { tone([[784, .18, .5, .05], [784, .18, .5]]); buzz([300, 100, 300]); say("You may be sliding. Check your seat."); sheet("<h2>You may be sliding</h2><p style='margin-top:10px'>Your position has slowly shifted. Check your seat and your belt when it's safe.</p>" + btn("reup", "I've fixed it") + btn("reup", "This is my normal position", "l")); }
  }

  /* ---------- The alarm ---------- */
  var alertOn = null, dropT = null;
  function raise(ev, line, test, far) {
    clearTimeout(dropT); $("#sheet").innerHTML = ""; $("#dark").innerHTML = ""; if (live) live.leanMsg = 0; unlock();
    var rec = test ? null : ev.id ? getEvent(ev.id) : addEvent({ type: ev.type, src: "auto", ok: null, f: ev.f });
    alertOn = { rec: rec, test: test, left: S.count };
    $("#alert").innerHTML = far ? '<div class="al" role="alertdialog" aria-label="Leaning too far"><div><h1 style="font-size:clamp(38px,13.6vw,54px)">Leaning too far</h1><div class="p">Sit up straight now, if it’s safe.</div></div><div class="pic">' + ART.glass + '</div><button class="btn" data-a="ok">I’m OK</button><button class="btn b" data-a="help">Get help</button><div class="p" style="font-weight:600;margin:0"><span id="cdl">Siren starts in</span> <span id="cd">' + S.count + '</span><span id="cds"></span></div></div>' : '<div class="al" role="alertdialog" aria-label="Are you OK?"><div><h1>Are you OK?</h1><div class="p">' + esc(test ? "This is only a test." : line) + '</div></div><div><div class="disc" id="cd">' + S.count + '</div><div class="p" id="cdl" style="font-weight:600">seconds until the siren</div></div><button class="btn" data-a="ok">I’m OK</button><button class="btn b" data-a="help">Get help</button><button class="link" data-a="dropped">I only dropped my phone</button></div>';
    var step = function () {
      var A = alertOn; if (!A) return;
      if (A.left > 0) { $("#cd").textContent = A.left; if (A.left % 5 === 0) say(far ? "You are leaning too far. Sit up, or tap I'm OK." : "Are you OK? Tap I'm OK."); else tone([[1046, .14, .55, .06], [1046, .14, .55]]); buzz([250, 120, 250]); A.left--; }
      else { clearInterval(A.iv); $("#cd").textContent = far ? "" : "!"; if (far) $("#cds").textContent = ""; $("#cdl").textContent = "Siren on. Tap a button to stop."; $(".al").classList.add("on"); sirenOn("Help needed. Someone may have fallen."); }
    };
    alertOn.iv = setInterval(step, 1000); step();
    if (S.loc) locate();
  }
  function endAlert() { var A = alertOn; if (A) clearInterval(A.iv); alertOn = null; sirenOff(); $("#alert").innerHTML = ""; return A; }
  function resume(fresh) {
    /* Still calibrated, so nothing fell: keep the same upright. Relearning it mid-lean would hide the lean. */
    if (live && eng.up0 && !fresh) { live.phase = "live"; if (eng.leanOn) { live.leanN = 0; live.leanMsg = performance.now() + 30000; } return; }
    if (live) { live.phase = "place"; live.until = performance.now() + 8000; live.beep = 0; say("Put your phone back in place."); } }
  function softDrop(e) {
    var rec = addEvent({ type: "drop", src: "auto", ok: null, f: e.f }); live.dropId = rec.id; tone([[784, .15, .45, .06], [588, .25, .45]]); buzz([200, 100, 200]); say("Phone dropped. Are you OK?");
    sheet("<h2>Phone dropped. Are you OK?</h2><p style='margin-top:10px'>If you don't answer in 20 seconds, the alarm starts.</p>" + btn("dropok", "I'm OK") + btn("dropfell", "I fell", "l"), 1);
    dropT = setTimeout(function () { if (live) raise({ id: rec.id }, "Your phone hit the ground."); }, 20000);
  }
  var pos = null;
  function locate() { try { navigator.geolocation.getCurrentPosition(function (p) { pos = p.coords; var a = $("#sms"); if (a) a.href = sms(); }, function () {}, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); } catch (e) {} }
  function sms() { var b = "I need help. " + (help.fell ? "I may have fallen. " : "") + "Please call me or come to me." + (S.loc && pos ? " I am here: https://maps.google.com/?q=" + pos.latitude.toFixed(5) + "," + pos.longitude.toFixed(5) : ""); return "sms:" + tel(S.phone) + "?&body=" + encodeURIComponent(b); }
  function help(fell) {
    var A = endAlert(); help.fell = !!(A && A.rec) || fell === true; unlock(); if (S.loc) locate(); var nm = esc(S.contact || "my contact");
    $("#alert").innerHTML = '<div class="al" role="dialog" aria-label="Get help" style="justify-content:flex-start"><h1>Get help</h1>' + (A && A.test ? '<div class="p">This is a test. These buttons are real.</div>' : "") +
      (S.phone ? '<a class="btn b" href="tel:' + esc(tel(S.phone)) + '">Call ' + nm + '</a><a class="btn" id="sms" href="' + esc(sms()) + '">Text ' + nm + "</a>" : '<div class="p">No contact saved yet. You can add one in Settings.</div>') +
      '<a class="btn' + (S.phone ? "" : " b") + '" href="tel:911">Call 911</a><button class="btn" data-a="siren">Sound the siren</button><button class="link" data-a="helpdone">I’m OK now</button></div>';
    help.rec = A && A.rec;
  }
  function what(rec) {
    $("#alert").innerHTML = ""; if (!rec) return resume();
    sheet("<h2>What happened?</h2><p style='margin-top:8px'>Your answer teaches FALL what is real.</p><div class='types'>" + [["fall", "I fell"], ["tip", "Slid or tipped"], ["stumble", "A stumble"], ["spasm", "A spasm"], ["drop", "Dropped phone"], ["no", "Nothing happened"]].map(function (o) { return '<button data-a="label" data-id="' + rec.id + '" data-v="' + o[0] + '">' + o[1] + "</button>"; }).join("") + "</div>" + btn("later", "Answer later", "l"), 1);
  }

  /* ---------- Screens ---------- */
  var view = "home", back = "home", form = {}, coach = null, checks = {};
  function btn(a, t, c, x) { return '<button class="btn ' + (c || "") + '" data-a="' + a + '" ' + (x || "") + ">" + t + "</button>"; }
  function head(t, b) { return '<div class="bar"><button class="ic" data-a="go" data-v="' + (b || "settings") + '">Back</button><span>' + t + "</span></div>"; }
  var IC = {
    share: svg(20, 22, '<path d="M10 14V2M5.5 6 10 1.8 14.5 6M4 10H2v10h16V10h-2" fill="none" stroke="' + K + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
    set: svg(26, 22, '<path d="M2 6h22M2 16h22" stroke="' + K + '" stroke-width="2.2" stroke-linecap="round"/>' + dot(17, 6, 4.2) + dot(9, 16, 4.2))
  };
  function usual() {
    var list = db.sessions.filter(function (s) { return s.mode === S.mode && s.place === S.place && s.ms > 120000; }), w = wheel() ? "ride" : "walk";
    if (list.length < 10) return "Learning your usual: " + list.length + " of 10 " + w + "s";
    var cur = list[list.length - 1], past = list.slice(0, -1).slice(-40), msg = "";
    if (cur.t < dayAgo(0)) return "FALL knows your usual from " + plural(list.length, w);
    [["sway", "More sway than your usual", 1], ["lean", "More leaning than your usual", 1], ["une", "Less even steps than your usual", 1], ["cad", "Slower steps than your usual", -1]].forEach(function (f) {
      var v = past.map(function (s) { return s[f[0]]; }), m = median(v); if (msg || !m || !cur[f[0]]) return;
      var mad = median(v.map(function (x) { return Math.abs(x - m); })) || m * .1; if (f[2] * (cur[f[0]] - m) > Math.max(3.5 * mad, m * .25)) msg = f[1];
    });
    return msg ? msg + ". Take extra care." : "Moving like your usual";
  }
  function homeSeated(big, n) {
    var wk = "", open = 0;
    for (var i = 6; i >= 0; i--) { var a = dayAgo(i), b = i ? dayAgo(i - 1) : Infinity, d = new Date(a), bad = db.events.some(function (e) { return e.t >= a && e.t < b && UNSTEADY[e.type] && real(e); }); if (bad) open++; wk += "<div>" + svg(30, 30, bad ? ring(15, 15, 10.5, 5) : dot(15, 15, 13)) + '<span class="sr">' + d.toLocaleDateString([], { weekday: "long" }) + (bad ? ", unsteady" : "") + '</span><span aria-hidden="true">' + (i ? "" : "<b>") + d.toLocaleDateString([], { weekday: "narrow" }) + (i ? "" : "</b>") + "</span></div>"; }
    return '<div class="hero grow"><div class="bar"><span>' + new Date().toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }) + '</span><span class="ics"><button class="ic" data-a="shareapp" aria-label="Share FALL">' + IC.share + '</button><button class="ic" data-a="go" data-v="settings" aria-label="Settings">' + IC.set + '</button></span></div><div class="hw">' + word(560) + "</div>" + fig(ART.board(n ? -11 : 0), "", "hf") + "<h1>" + big + "</h1><p>" + usual() + '</p></div><div class="card"><div class="week" style="margin:0">' + wk + "</div>" + (open ? '<p style="font-size:15px;margin-top:8px">Open circle: an unsteady day</p>' : "") + "</div>" + btn("begin", "Start rolling", "y");
  }
  var V = {
    ride: function () {
      var r = ride, n = function (t) { return r.evs.map(getEvent).filter(function (e) { return e && e.type === t && real(e); }).length; }, f = n("fall") + n("tip"), p = n("spasm"), m = Math.max(1, Math.round(r.ms / 6e4));
      return '<div class="hero grow"><div class="bar"><span>Your ride</span><span>' + plural(m, "minute") + "</span></div>" + fig(ART.dial(Math.round(14 * Math.min(1, r.mid / r.limit)), Math.min(30, r.mid)), "width:100%;max-height:40dvh;margin:auto 0 14px") + '<h1 class="l">' + (f ? plural(f, "fall or tip", "falls or tips") : !r.bends ? "A steady ride" : r.bends < 4 && r.mid < r.limit * .6 ? "Mostly steady" : "A lot of leaning") + "</h1><p>" + (r.bends ? "You leaned past your limit " + plural(r.bends, "time") + "." : "You stayed within your limit.") + '</p></div><div class="card"><div class="two"><div><div class="big">' + r.far + '°</div><div class="p">Furthest lean</div></div><div><div class="big">' + (r.way ? r.way[0].toUpperCase() + r.way.slice(1) : "None") + '</div><div class="p">Most common way</div></div></div></div><div class="card"><div class="two"><div><div class="big">' + f + '</div><div class="p">Falls and tips</div></div><div><div class="big">' + p + '</div><div class="p">' + (p === 1 ? "Spasm" : "Spasms") + " marked</div></div></div></div>" + btn("go", "Done", "y", 'data-v="home"') + '<div style="height:var(--bot)"></div>';
    },
    welcome: function () { return '<div class="hero grow">' + word(560) + '<h1 class="l" style="margin-top:26px">Know when you’re unsteady</h1></div><div class="card"><h2>Please read this first</h2><p style="margin-top:8px">This is a test version. It can miss falls. It only works while the app is open and the screen is on. It can’t call anyone by itself.</p><p style="margin-top:8px">Keep using the phone, call button, seatbelt, and helpers you rely on now. Never fall on purpose to test it.</p></div>' + btn("agree", "I understand", "y") + '<div style="height:var(--bot)"></div>'; },
    mode: function () {
      var o = [["foot", "On foot", "Steps, sway, stumbles", svg(72, 100, bar(36, 27, 23, 46, 5))], ["wheelchair", "Wheelchair", "Leaning, sliding, tipping", svg(72, 100, ring(39, 58, 27, 9) + dot(18, 18, 14) + dot(13, 90, 7))], ["walker", "Walker, cane", "Steps and support", svg(72, 100, bar(24, 24, 19, 50, 5) + dot(58, 83, 9) + dot(58, 24, 9))]];
      return '<div class="hero">' + (S.mode && back !== "first" ? head("", back) : "") + '<div style="width:150px;margin-bottom:18px">' + word(560) + '</div><h1 class="l">How do you move?</h1><p>You can switch at any time.</p></div>' + o.map(function (m) { return '<button class="opt" data-a="mode" data-v="' + m[0] + '" aria-pressed="' + (S.mode === m[0]) + '">' + m[3] + '<span><span class="big">' + m[1] + '</span><span class="p">' + m[2] + "</span></span></button>"; }).join("") + '<div style="height:var(--bot)"></div>';
    },
    home: function () {
      var today = db.events.filter(function (e) { return e.t >= dayAgo(0) && UNSTEADY[e.type] && real(e); }), falls = today.filter(function (e) { return e.type === "fall"; }).length, ses = db.sessions.some(function (s) { return s.t >= dayAgo(0); });
      var big = falls ? plural(falls, "fall") + " today" : today.length ? plural(today.length, "unsteady moment") : ses ? "Steady so far today" : "Ready when you are", H = Math.max(330, Math.min(600, innerHeight * .68)), wk = "";
      for (var i = 6; i >= 0; i--) { var a = dayAgo(i), b = i ? dayAgo(i - 1) : Infinity, bad = db.events.some(function (e) { return e.t >= a && e.t < b && UNSTEADY[e.type] && real(e); }), n = new Date(a).toLocaleDateString([], { weekday: "narrow" }); wk += "<div>" + svg(34, 78, bad ? bar(17, 18, 16, 42, 4) : dot(17, 18, 16) + dot(17, 60, 16)) + '<span class="sr">' + new Date(a).toLocaleDateString([], { weekday: "long" }) + (bad ? ", unsteady" : "") + '</span><span aria-hidden="true">' + (i ? n : "<b>" + n + "</b>") + "</span></div>"; }
      if (wheel()) return homeSeated(big, today.length);
      return '<div class="hero grow"><div class="bar" style="margin-bottom:auto"><span>' + new Date().toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }) + '</span><span class="ics"><button class="ic" data-a="shareapp" aria-label="Share FALL">' + IC.share + '</button><button class="ic" data-a="go" data-v="settings" aria-label="Settings">' + IC.set + '</button></span></div><div style="margin:18px 0 20px">' + word(H) + "</div><h1>" + big + "</h1><p>" + usual() + '</p></div><div class="card"><div style="display:flex;justify-content:space-between;align-items:center;font-size:17px;font-weight:600"><span>Last 7 days</span><span class="legend">' + svg(12, 24, bar(6, 6, 5.5, 12, 2)) + 'Unsteady day</span></div><div class="week">' + wk + "</div></div>" + btn("begin", wheel() ? "Start rolling" : "Start walking", "y");
    },
    pre: function () {
      var w = wheel(), P = { chest: "on your chest, screen facing out", chair: "fixed to your chair, screen facing you", pocket: "in a snug pocket" }[S.place];
      var art = w ? svg(358, 150, '<path d="M-60 50h210v50H-60zM208 50h210v50H208z" fill="' + K + '"/>' + bar(122, 75, 48, 114, 16, K, 1), 'style="overflow:visible;max-width:100%;margin:0 auto"') : svg(280, 210, bar(70, 52, 46, 106, 14) + dot(210, 52, 46) + dot(210, 158, 46), 'style="margin:0 auto;max-width:100%"');
      return '<div class="hero grow" style="overflow:hidden"><div class="bar" style="margin-bottom:auto"><span>Before you ' + (w ? "roll" : "walk") + '</span><button class="ic" data-a="place">Phone position</button></div><div style="margin:20px 0">' + art + '</div><h1 class="xl">' + (w && S.belt ? "Is your<br>seatbelt on?" : "Is your phone secure?") + "</h1><p>FALL expects your phone " + P + ".</p></div>" +
        (w && S.belt ? btn("start", "Yes, it’s on", "y", 'data-v="1"') + btn("start", "Remind me in a minute", "", 'data-v="0"') : btn("start", "Yes, start", "y", 'data-v=""'));
    },
    live: function () {
      return '<div class="hero grow" id="lh"><div class="bar" style="margin-bottom:auto"><span>' + (wheel() ? "Rolling" : "Walking") + '</span><span id="lt" style="font-variant-numeric:tabular-nums">0:00</span></div><svg id="fig" aria-hidden="true" viewBox="-4 -4 348 320" style="width:100%;max-height:42dvh;margin:10px 0 16px"></svg><h1 class="l" id="lb"></h1><p id="ls"></p></div><div class="card"><div class="two"><div><div class="big" id="a1"></div><div class="p" id="a2"></div></div><div><div class="big" id="b1"></div><div class="p" id="b2"></div></div></div></div><div class="pair">' + btn("stop", "Stop") + btn("mark", "Mark", "o", 'id="mk"') + '</div><div class="foot"><button class="link" data-a="upright">Set upright</button><button class="link" data-a="dark">Pocket lock</button></div><div style="height:var(--bot)"></div>';
    },
    log: function () {
      var wk = db.events.filter(function (e) { return e.t >= dayAgo(6); }).length;
      return '<div class="hero"><div style="display:flex;justify-content:space-between;align-items:center"><div><h1 class="xl">Log</h1><p>' + (wk ? plural(wk, "moment") : "Nothing") + ' in the last 7 days</p></div><button class="add" data-a="add" aria-label="Add a moment">' + svg(34, 34, '<path d="M17 3v28M3 17h28" stroke="' + K + '" stroke-width="4.5" stroke-linecap="round"/>') + "</button></div></div>" +
        (db.events.length ? db.events.slice(0, V.max || 60).map(function (e) {
          var q = e.ok === null, no = e.ok === false, nm = q ? ASK[e.type] || NAME[e.type] : no ? "Not a " + { fall: "fall", tip: "tip", stumble: "stumble", drop: "phone drop" }[e.type] : NAME[e.type];
          return '<div class="row ' + (q ? "ask" : "") + '"><button class="in" data-a="edit" data-id="' + e.id + '"><span class="k">' + ICO[no ? "no" : e.type] + '</span><span class="n"><b>' + nm + "</b><span>" + dayName(e.t) + (e.where ? ", " + esc(e.where) : "") + '</span></span><span class="w">' + clock(e.t) + "</span></button>" + (q ? '<div class="yn"><button data-a="yes" data-id="' + e.id + '">Yes</button><button data-a="no" data-id="' + e.id + '">No</button></div>' : "") + "</div>";
        }).join("") + (db.events.length > (V.max || 60) ? btn("more", "Show older", "o s") : "") : '<div class="card"><h2>No moments yet</h2><p style="margin-top:8px">FALL adds falls, stumbles, and phone drops. Tap the plus to add a spasm, a dizzy spell, or anything it missed.</p></div>') + btn("go", "Share with my doctor", "o s", 'data-v="report"') + '<div style="height:6px"></div>';
    },
    transfer: function () {
      var L = ["Brakes locked", "Footrests out of the way", "Helper or board ready", "Seatbelt off last"], n = L.filter(function (x, i) { return checks[i]; }).length;
      return '<div class="hero grow"><div class="bar" style="margin-bottom:auto"><span>Transfer check</span>' + (n ? '<button class="ic" data-a="recheck">Start over</button>' : "") + '</div><h1 class="xl" style="margin-top:18px">' + (n === 4 ? "Go ahead, slowly" : "Ready to transfer?") + "</h1><p>" + (n === 4 ? "Stop if you feel dizzy or weak." : n + " of 4 done") + "</p></div>" + L.map(function (t, i) { return '<button class="chk" data-a="check" data-v="' + i + '" aria-pressed="' + !!checks[i] + '">' + (checks[i] ? svg(44, 44, dot(22, 22, 22) + '<path d="M13 23l6 6 12-13" fill="none" stroke="' + G + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>') : svg(44, 44, ring(22, 22, 19, 5))) + t + "</button>"; }).join("") + btn("help", "I need help", "o") + '<div class="foot"><button class="link" data-a="coach">Getting out of bed? Use the timer</button></div>';
    },
    coach: function () {
      var c = coach, W = wheel(), steps = function (o) { var on = c.s === "wait"; return svg(358, 124, (on ? bar(62, 62, 50, 117, 11, K, 1) + ring(296, 62, 47.5, 5) : bar(62, 62, 50, 117, 11, K, 1) + bar(179, 62, 50, 117, 11, K, 1)) + [[62, "Sit", "#fff"], [179, "Wait", on ? Y : "#fff"], [296, W ? "Move" : "Stand", on ? K : Y]].map(function (t) { return '<text x="' + t[0] + '" y="70" text-anchor="middle" font-size="23" font-weight="650" fill="' + t[2] + '">' + t[1] + "</text>"; }).join(""), 'style="max-width:100%;height:auto;margin:8px auto 0"'); };
      if (c.s === "dizzy") return '<div class="hero grow"><div class="bar" style="margin-bottom:auto"><span>Feeling dizzy</span></div><h1 class="xl">Don’t get up yet</h1><p style="font-size:19px">Stay sitting, or lie back down. Get help if it doesn’t pass, or if you faint, have chest pain, or have trouble breathing.</p></div><div class="card"><p>Logged. If this happens often when you get up, tell your doctor.</p></div>' + btn("coach", "Wait again") + btn("help", "Get help", "o");
      return '<div class="hero grow"><div class="bar"><span>' + (W ? "Sit up slowly" : "Stand up slowly") + "</span>" + (W ? '<button class="ic" data-a="go" data-v="transfer">Back</button>' : "") + "</div>" + steps() + (c.s === "wait" ? '<div style="margin:auto 0"><div class="num" id="cn">' + c.left + '</div><p class="c" style="font-size:20px;font-weight:600">seconds left to sit</p></div>' : '<h1 class="xl" style="margin:auto 0 0">' + (W ? "Now move slowly" : "Now stand slowly") + "</h1>") + '</div><div class="card"><h2>' + (c.s === "wait" ? (W ? "Feet supported" : "Feet flat on the floor") : "Hold on to something solid") + '</h2><p style="margin-top:8px">' + (c.s === "wait" ? "Look straight ahead and breathe. FALL will tell you when to " + (W ? "move." : "stand.") : "Stay still for a moment before you go.") + "</p></div>" + (c.s === "wait" ? "" : btn("coachdone", W ? "Go to transfer check" : "I feel steady", "y")) + btn("dizzy", "I feel dizzy");
    },
    settings: function () {
      var sw = function (k, t, d) { return '<button class="sw" role="switch" aria-checked="' + !!S[k] + '" data-a="sw" data-v="' + k + '"><span>' + t + (d ? "<small>" + d + "</small>" : "") + "</span><i></i></button>"; }, seg = function (k, o) { return '<div class="seg">' + o.map(function (x) { return '<button data-a="seg" data-k="' + k + '" data-v="' + x[0] + '" aria-pressed="' + (String(S[k]) === String(x[0])) + '">' + x[1] + "</button>"; }).join("") + "</div>"; };
      return '<div class="hero">' + head("", "home") + '<h1 class="xl" style="margin-top:14px">Settings</h1></div>' +
        '<div class="card"><h2>Who to contact</h2><label class="f">Name<input data-in="contact" autocomplete="off" value="' + esc(S.contact) + '"></label><label class="f">Mobile number<input data-in="phone" type="tel" autocomplete="off" value="' + esc(S.phone) + '"></label><div style="height:8px"></div>' + sw("loc", "Add my location to the text", "Asks for permission. Nothing is sent until you press send.") + "</div>" +
        '<div class="card"><h2>How FALL watches</h2><p style="margin-top:12px;font-weight:600">Where is your phone?</p>' + seg("place", [["chest", "Chest"], ["chair", "Chair"], ["pocket", "Pocket"]]) + '<p style="margin-top:10px">' + ({ chest: "Best for wheelchair users. Use a chest strap or pouch with the screen facing out.", chair: "Feels the chair tipping. It can’t feel you leaning or sliding.", pocket: "Feels falls. It can’t tell which way you lean." })[S.place] + '</p><p style="margin-top:16px;font-weight:600">Sensitivity</p>' + seg("level", [["low", "Fewer alarms"], ["medium", "Medium"], ["high", "Catch more"]]) + '<p style="margin-top:16px;font-weight:600">Time to answer before the siren</p>' + seg("count", [[15, "15 sec"], [30, "30 sec"], [60, "60 sec"]]) + '<p style="margin-top:16px;font-weight:600">Wait before getting up</p>' + seg("coach", [[30, "30 sec"], [60, "60 sec"], [120, "2 min"]]) + '<div style="height:10px"></div>' + sw("voice", "Spoken warnings") + sw("belt", "Ask about my seatbelt") + btn("test", "Test the alarm", "l s") + btn("go", "Change how I move", "l s", 'data-v="mode"') + "</div>" +
        '<div class="card"><h2>My data</h2><p style="margin-top:8px">Everything stays on this phone unless you share it. Back up once a week: clearing your browser data deletes it.</p>' + sw("full", "Keep every recording", "Uses about 6 MB an hour. Off: keeps 5 minutes before and 1 minute after each moment.") + btn("exp", "Export event log", "l s", 'data-v="events"') + btn("exp", "Export minute by minute", "l s", 'data-v="minutes"') + btn("exp", "Export motion recordings", "l s", 'data-v="clips"') + btn("backup", "Back up everything", "s") + '<label class="btn l s" style="cursor:pointer">Restore a backup<input type="file" accept=".json,application/json" id="rest" class="sr"></label>' + btn("wipe", "Delete everything", "l s") + "</div>" +
        '<div class="card"><h2>Share and install</h2>' + btn("go", "Add to Home Screen", "s", 'data-v="install"') + btn("shareapp", "Share FALL", "l s") + '</div><div class="card"><h2>About this test version</h2><p style="margin-top:8px">FALL is not a medical device and hasn’t been proven to prevent falls. It can miss falls and raise false alarms. It stops watching when the screen turns off or you open another app.</p></div><div style="height:6px"></div>';
    },
    install: function () {
      return '<div class="hero">' + head("") + '<h1 class="l" style="margin-top:14px">Add FALL to your Home Screen</h1><p>It opens full screen, like any other app.</p></div>' + (V.prompt ? btn("install", "Install now", "y") : "") +
        '<div class="card"><h2>iPhone with Safari</h2><ol><li>Open FALL in Safari.</li><li>Tap the Share button, the square with an arrow. You may need to tap the three dots first.</li><li>Scroll down and tap Add to Home Screen.</li><li>Tap Add.</li></ol></div><div class="card"><h2>iPhone with Chrome</h2><ol><li>Open FALL in Chrome.</li><li>Tap the Share button by the web address.</li><li>Tap Add to Home Screen. You may need to tap More first.</li><li>Tap Add.</li></ol></div><div class="card"><h2>Android with Chrome</h2><ol><li>Open FALL in Chrome.</li><li>Tap the three dots at the top right.</li><li>Tap Add to Home screen, then Install.</li></ol></div><div class="card"><p>Set it up once on the Home Screen version. On iPhone, it keeps its own log, separate from the browser.</p></div>' + btn("shareapp", "Share FALL") + '<div style="height:6px"></div>';
    },
    report: function () {
      var r = report(); return '<div class="hero">' + head("", "log") + '<h1 class="l" style="margin-top:14px">FALL summary for medical team</h1><p>' + r.range + '</p></div><div class="card"><div class="two" style="flex-wrap:wrap;row-gap:18px">' + r.counts.map(function (c) { return '<div style="flex:1 0 40%"><div class="big">' + c[1] + '</div><div class="p">' + c[0] + "</div></div>"; }).join("") + '</div></div><div class="card"><h2>Each moment</h2>' + (r.list.length ? r.list.map(function (l) { return '<p style="margin-top:10px">' + esc(l) + "</p>"; }).join("") : '<p style="margin-top:8px">None logged.</p>') + '</div><div class="card"><p>' + r.note + '</p></div><div class="np" style="display:contents">' + btn("sharereport", "Share summary", "y") + btn("print", "Print or save as PDF", "o s") + "</div>";
    }
  };
  function report() {
    var from = dayAgo(29), ev = db.events.filter(function (e) { return e.t >= from && real(e); }), se = db.sessions.filter(function (s) { return s.t >= from; }), n = function (t) { return ev.filter(function (e) { return e.type === t; }).length; }, d = function (t) { return new Date(t).toLocaleDateString([], { month: "short", day: "numeric" }); };
    return { range: d(from) + " to " + d(Date.now()), counts: [["Falls", n("fall")], ["Slid or tipped", n("tip")], ["Stumbles", n("stumble")], ["Spasms", n("spasm")], ["Dizzy spells", n("dizzy")], ["Hours watched", (se.reduce(function (a, s) { return a + s.ms - (s.off || 0); }, 0) / 36e5).toFixed(1)]],
      list: ev.filter(function (e) { return e.type !== "drop"; }).map(function (e) { return d(e.t) + ", " + clock(e.t) + ": " + NAME[e.type] + (e.where ? ", " + e.where : "") + (e.ok === null ? " (detected, not confirmed)" : "") + (e.note ? ". " + e.note : ""); }),
      note: "From the FALL app, a test version. Entries are self-reported or detected by a phone and may be incomplete. Not a diagnosis." };
  }
  function render(top) {
    var v = $("#view"), y = v.scrollTop; v.innerHTML = V[view](); v.scrollTop = top ? 0 : y;
    var w = wheel(), tab = { pre: "pre", log: "log", report: "log", transfer: "up", coach: "up" }[view] || "home", hide = /^(welcome|live|mode|install|ride)$/.test(view), nav = $("#nav"), c = 'var(--c)';
    nav.hidden = hide; if (!hide) nav.innerHTML = [["home", "Today", dot(14, 14, 11, c)], ["pre", w ? "Roll" : "Walk", dot(8, 8, 6, c) + dot(20, 20, 6, c)], ["log", "Log", dot(8, 8, 5.5, c) + dot(20, 8, 5.5, c) + dot(8, 20, 5.5, c) + dot(20, 20, 5.5, c)], ["up", w ? "Transfer" : "Stand up", bar(14, 7, 6.5, 14, 2.5, c)]].map(function (t) { return '<button data-a="tab" data-v="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : "") + ">" + svg(28, 28, t[2]) + t[1] + "</button>"; }).join("");
    if (view === "live") { seen = null; paint(); }
  }
  function go(v) { if (v !== "coach") stopCoach(); if (live && (v === "pre" || v === "home")) v = "live"; view = v; render(true); }
  function sheet(h, keep) { $("#sheet").innerHTML = '<div class="sh" role="dialog" data-keep="' + (keep || "") + '">' + h + "</div>"; }
  function closeSheet() { $("#sheet").innerHTML = ""; }
  function toast(a, b) { sheet("<h2>" + esc(a) + '</h2><p style="margin-top:10px">' + esc(b) + "</p>" + btn("close", "OK")); }

  /* The live picture: you, leaning the way you are leaning */
  var seen = null;
  function frame() {
    if (!live) return; requestAnimationFrame(frame); var g = $("#fig"); if (!g || document.hidden) return; var now = performance.now(); if (now - (frame.t || 0) < 50) return; frame.t = now;
    var w = wheel(), L = live, h;
    if (w && (L.phase === "place" || L.phase === "cal")) { g.innerHTML = ART.circle(L.phase === "place" ? .02 : .04 + .96 * (now - (L.calAt || now)) / 2500); seen = null; return; }
    var ok = L.phase === "live" && eng.up0, deg = ok ? (!w && S.place === "pocket" ? eng.sway : eng.lean) : 0, v = seen || (seen = { a: 0, way: "forward", t: now });
    /* Change the view only for a clear lean, so the picture does not flicker */
    var way = ok ? eng.direction() || "forward" : "forward"; if (way === v.way || deg < 8) v.t = now; else if (now - v.t > 350) { v.way = way; v.a = 0; v.t = now; }
    v.a += (deg - v.a) * .3; var a = Math.min(72, v.a), neg = v.way === "left" || v.way === "back" ? -1 : 1, chair = S.place === "chair";
    if (!w) h = ART.stand(a * neg); else if (v.way === "left" || v.way === "right") h = ART.behind(a * neg, chair); else if (v.way === "back" || chair) h = ART.tilt(a * neg); else h = ART.side(a);
    g.innerHTML = h + (ok ? txt(w ? (v.way === "right" ? 26 : 244) : neg > 0 ? 244 : 34, 74, Math.round(v.a) + "°", 44) : "");
  }
  function paint() {
    if (view !== "live" || !live || !$("#lb")) return; var L = live, w = wheel(), b, s, put = function (i, t) { var e = $(i); if (e.textContent !== t) e.textContent = t; }, lean = L.phase === "live" && eng.leanOn;
    if (L.lost) { b = "Sensing stopped"; s = "Tap Stop, then start again."; }
    else if (L.phase === "none") { b = "No motion sensor"; s = "Use a phone, and allow motion access if asked."; }
    else if (L.phase === "place") { b = "Put your phone in place"; s = "Starting in " + Math.max(1, Math.ceil((L.until - performance.now()) / 1000)); }
    else if (L.phase === "cal") { b = "Hold still"; s = w ? "Sit the way you normally do. FALL is learning your upright position." : "Learning your upright position"; }
    else if (w) { b = lean ? (L.dir === "back" ? "Tipping back" : L.dir === "forward" ? "Leaning forward" : L.dir ? "Leaning " + L.dir : "Leaning") : eng.lean > eng.level.lean * .6 ? "Shifting a little" : "Sitting steady"; s = lean ? (L.dir === "back" ? "Lean forward when it’s safe." : L.dir === "forward" ? "Sit back when it’s safe." : "Sit up straight when it’s safe.") : L.nowake ? "Keep the screen on. Tap it now and then." : !eng.up0 ? "Tap Set upright when your phone is back in place." : S.place === "chair" ? "This is your chair’s tilt, not your body’s." : "0° is your own upright."; }
    else if (S.place !== "pocket" && eng.up0 && eng.lean > eng.level.lean) { var wy = eng.direction(); b = "Leaning" + (wy ? " " + wy : ""); s = "Slow down and steady yourself."; }
    else { b = eng.sway > 7 ? "Swaying" : eng.sway > 4 ? "A little sway" : "Steady"; s = L.nowake ? "Keep the screen on. Tap it now and then." : S.place === "pocket" ? "Degrees of sway" : "0° is your own upright."; }
    put("#lb", b); put("#ls", s); put("#lt", mmss(Date.now() - L.zero)); $("#lh").style.background = lean ? Y : "";
    var early = w && (L.phase === "place" || L.phase === "cal"), mk = $("#mk"); put("#mk", early ? "Start over" : "Mark"); mk.dataset.a = early ? "again" : "mark";
    if (w) { put("#a1", L.belt ? "Belt on" : L.belt === false ? "Belt off" : "Belt"); put("#a2", L.belt ? "You confirmed it" : L.belt === false ? "Put it on when you can" : "Not asked"); if (!early) put("#b1", performance.now() - L.perf - eng.lastJolt < 8000 && eng.lastJolt ? "Bumpy" : "Smooth"); if (early) { put("#b1", String(Math.max(0, Math.ceil(((L.phase === "place" ? L.until : (L.calAt || 0) + 2500) - performance.now()) / 1000)))); put("#b2", "Seconds left"); } else put("#b2", "Ride, " + plural(eng.jolts, "bump")); }
    else { put("#a1", String(eng.steps)); put("#a2", "Steps"); put("#b1", eng.cadence() ? String(eng.cadence()) : "–"); put("#b2", "Steps a minute"); }
  }

  /* Getting up slowly */
  function stopCoach() { if (coach) clearInterval(coach.iv); coach = null; }
  function startCoach() { stopCoach(); unlock(); var W = wheel(); coach = { s: "wait", end: Date.now() + S.coach * 1000, left: S.coach }; say((W ? "Sit up" : "Sit") + " and wait."); coach.iv = setInterval(function () { var c = coach; if (!c) return; var l = Math.max(0, Math.ceil((c.end - Date.now()) / 1000)); if (l !== c.left) { c.left = l; if ($("#cn")) $("#cn").textContent = l; } if (!l) { clearInterval(c.iv); c.s = "up"; tone([[660, .12, .4, .04], [880, .2, .4]]); buzz([200, 80, 200]); say(W ? "If you feel steady, move slowly." : "If you feel steady, stand slowly. Hold on to something solid."); if (view === "coach") render(); } }, 250); view = "coach"; render(true); }

  /* ---------- Log entry form ---------- */
  function local(t) { var d = new Date(t - new Date(t).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); }
  function entry(e) {
    form = e ? { id: e.id, type: e.type } : { type: live ? "spasm" : "" }; var t = e ? e.t : Date.now();
    sheet("<h2>" + (e ? "Edit this moment" : "Add a moment") + "</h2><div class='types'>" + ["fall", "tip", "stumble", "spasm", "dizzy", "drop"].map(function (k) { return '<button data-a="type" data-v="' + k + '" aria-pressed="' + (form.type === k) + '">' + NAME[k] + "</button>"; }).join("") + '</div><label class="f">When<input type="datetime-local" id="fw" max="' + local(Date.now() + 6e4) + '" value="' + local(t) + '"></label><label class="f"><span id="fl">' + (form.type === "spasm" ? "Where on your body?" : "Where were you?") + '</span><input id="fp" maxlength="60" value="' + esc(e ? e.where : "") + '"></label><label class="f">Notes<textarea id="fn" rows="2" maxlength="400" placeholder="What you were doing, how you slept, medicine changes">' + esc(e ? e.note : "") + "</textarea></label>" + btn("saveentry", "Save") + (e ? btn("delentry", "Delete", "l", 'data-id="' + e.id + '"') : "") + btn("close", "Cancel", "l"));
  }
  function saveEntry() {
    if (!form.type) { $(".sh h2").textContent = "Choose what happened"; $(".sh").scrollTop = 0; return; }
    var w = new Date($("#fw").value).getTime(), o = { type: form.type, where: $("#fp").value.trim(), note: $("#fn").value.trim(), ok: true }, e = form.id && getEvent(form.id);
    if (!(w > 0)) w = Date.now(); if (e) { if (local(e.t) !== local(w)) o.t = w; if (e.type !== o.type && !e.was) o.was = e.type; Object.assign(e, o); db.events.sort(function (a, b) { return b.t - a.t; }); save(); }
    else { if (Math.abs(w - Date.now()) < 6e4) w = Date.now(); o.t = w; addEvent(o); }
    closeSheet(); render();
  }

  /* ---------- Sharing and export ---------- */
  function shareText(d) { if (navigator.share) return navigator.share(d).catch(function (e) { if (e && e.name !== "AbortError") copy(d); }); copy(d); }
  function copy(d) { var t = (d.text || "") + (d.url ? "\n" + d.url : ""); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copied", "Paste it into a message or an email."); }).catch(function () { toast("Copy this", t); }); }
  function give(name, type, parts) {
    var b = new Blob(parts, { type: type }), f; try { f = new File([b], name, { type: type }); } catch (e) {}
    var down = function () { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); };
    /* The file takes a moment to build, so ask for a fresh tap before sharing */
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && navigator.maxTouchPoints > 0) { give.f = function () { navigator.share({ files: [f] }).catch(function (e) { if (e && e.name !== "AbortError") down(); }); }; give.d = down; sheet("<h2>Your file is ready</h2><p style='margin-top:8px'>" + esc(name) + ", " + (b.size > 1e6 ? (b.size / 1e6).toFixed(1) + " MB" : Math.ceil(b.size / 1e3) + " KB") + "</p>" + btn("sendfile", "Share or save") + btn("downfile", "Download", "l") + btn("close", "Cancel", "l")); }
    else down();
  }
  function cell(v) { v = v == null ? "" : String(v); if (/^[=+\-@\t]/.test(v) && isNaN(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function csv(h, rows) { return h.join(",") + "\n" + rows.map(function (r) { return r.map(cell).join(","); }).join("\n") + "\n"; }
  function stamp() { return local(Date.now()).slice(0, 10); }
  function exportIt(k) {
    if (k === "events") return give("FALL events " + stamp() + ".csv", "text/csv", [csv(["id", "time", "type", "answer", "source", "where", "notes", "mode", "phone_position", "first_detected_as", "peak_g", "turn_degrees", "weightless_ms"], db.events.map(function (e) { var f = e.f || {}; return [e.id, new Date(e.t).toISOString(), e.type, e.ok === null ? "not answered" : e.ok ? "yes" : "no", e.src === "auto" ? "detected" : "added", e.where, e.note, e.mode, e.place, e.was || "", f.peak, f.turn, f.weightless]; }))]);
    if (k === "minutes") return all("minutes").then(function (m) { give("FALL minutes " + stamp() + ".csv", "text/csv", [csv(["time", "session", "mode", "phone_position", "sway_degrees", "lean_degrees", "steps_per_minute", "step_unevenness_percent", "steps_so_far", "bumps_so_far", "lean_warnings_so_far"], m.map(function (x) { return [new Date(x.t).toISOString(), x.sid, x.mode, x.place, x.sway, x.lean, x.cadence, x.uneven, x.steps, x.jolts, x.leans]; }))]); });
    all("clips").then(function (c) {
      var parts = ["recording,type,time_ms_since_1970,accel_x_ms2,accel_y_ms2,accel_z_ms2,turn_alpha_dps,turn_beta_dps,turn_gamma_dps\n"];
      c.forEach(function (r) { var d = r.data, ev = getEvent(r.id), l = [], i; for (i = 0; i < d.length; i += 7) l.push(r.id + "," + (ev ? ev.type : r.kind) + "," + Math.round(r.start + d[i]) + "," + d[i + 1].toFixed(3) + "," + d[i + 2].toFixed(3) + "," + d[i + 3].toFixed(3) + "," + d[i + 4].toFixed(2) + "," + d[i + 5].toFixed(2) + "," + d[i + 6].toFixed(2)); if (l.length) parts.push(l.join("\n") + "\n"); });
      if (!c.length) return toast("No recordings yet", "FALL saves one each time something happens or you tap Mark."); give("FALL recordings " + stamp() + ".csv", "text/csv", parts);
    });
  }
  function b64(f) { var u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength), s = "", i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  function backup() { Promise.all([all("clips"), all("minutes")]).then(function (r) { give("FALL backup " + stamp() + ".json", "application/json", [JSON.stringify({ app: "FALL", v: 1, db: db, minutes: r[1], clips: r[0].map(function (c) { return Object.assign({}, c, { data: b64(c.data) }); }) })]); }); }
  function restore(file) {
    file.text().then(function (t) {
      var j = JSON.parse(t); if (j.app !== "FALL" || !j.db || !Array.isArray(j.db.events)) throw 0;
      var okType = function (e) { return e && NAME[e.type] && /^[a-z0-9]+$/.test(e.id) && e.t > 0; }, have = {}; db.events.forEach(function (e) { have[e.id] = 1; }); j.db.events.filter(okType).forEach(function (e) { if (!have[e.id]) db.events.push(e); }); db.events.sort(function (a, b) { return b.t - a.t; });
      have = {}; db.sessions.forEach(function (s) { have[s.id] = 1; }); (j.db.sessions || []).forEach(function (s) { if (s && s.t > 0 && !have[s.id]) db.sessions.push(s); }); db.sessions.sort(function (a, b) { return a.t - b.t; });
      if (!S.phone && j.db.set) { S.phone = tel(j.db.set.phone || ""); S.contact = String(j.db.set.contact || ""); } save();
      return Promise.all((j.minutes || []).map(function (m) { return put("minutes", m); }).concat((j.clips || []).map(function (c) { var s = atob(c.data), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return put("clips", Object.assign({}, c, { data: new Float32Array(u.buffer) })); })));
    }).then(function () { render(); toast("Backup restored", "It was added to what was already here."); }).catch(function () { toast("That file didn't work", "Choose a FALL backup file. Its name ends in .json."); });
  }

  /* ---------- Taps ---------- */
  var A = {
    agree: function () { S.agreed = true; save(); back = "first"; go("mode"); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} },
    mode: function (d) { if (live) return toast("Stop first", "Tap Stop before you change how you move."); S.mode = d.v; if (d.v !== "wheelchair" && S.place === "chair") S.place = "chest"; save(); var f = back === "first"; back = "settings"; if (f && !S.phone) { go("home"); sheet('<h2>Who should FALL help you reach?</h2><p style="margin-top:8px">One tap will call or text them. FALL can’t do it for you.</p><label class="f">Name<input id="cn1" autocomplete="off"></label><label class="f">Mobile number<input id="cp1" type="tel" autocomplete="off"></label>' + btn("savecontact", "Save") + btn("close", "Skip for now", "l")); } else go("home"); },
    savecontact: function () { S.contact = $("#cn1").value.trim(); S.phone = $("#cp1").value.trim(); save(); closeSheet(); },
    go: function (d) { if (d.v === "mode") back = "settings"; go(d.v); }, tab: function (d) { if (d.v === "up") wheel() ? go("transfer") : startCoach(); else go(d.v); },
    begin: function () { go("pre"); }, start: function (d) { start(d.v === "" ? undefined : d.v === "1"); },
    place: function () { sheet("<h2>Where is your phone?</h2>" + [["chest", "Chest, screen facing out"], wheel() ? ["chair", "Fixed to my chair, facing me"] : null, ["pocket", "Snug pocket"]].filter(Boolean).map(function (o) { return btn("setplace", o[1], S.place === o[0] ? "" : "l", 'data-v="' + o[0] + '"'); }).join("") + '<p style="margin-top:14px">A chest strap or pouch works best. On your chair, FALL feels the chair tip but not your own lean.</p>'); },
    setplace: function (d) { S.place = d.v; save(); closeSheet(); render(); },
    stop: function () { stop(); }, mark: function () { entry(); }, again: function () { if (live) { live.phase = "place"; live.until = performance.now() + 10000; live.beep = 0; say("Put your phone in place."); paint(); } }, upright: function () { setUpright(); },
    dark: function () { $("#dark").innerHTML = svg(60, 106, bar(30, 27, 25, 52, 6, "#3a3f37")) + "<p>FALL is watching.<br>Tap anywhere to unlock.</p>"; },
    belt: function () { if (live) live.belt = true; closeSheet(); }, beltlater: function () { if (live) live.beltAt = Date.now() + 60000; closeSheet(); },
    reup: function () { closeSheet(); setUpright(); },
    ok: function () { var a = endAlert(); if (a && a.test) return render(); what(a && a.rec); },
    dropped: function () { var a = endAlert(); if (a && a.rec) { if (a.rec.type !== "drop") a.rec.was = a.rec.was || a.rec.type; a.rec.type = "drop"; a.rec.ok = true; save(); } if (!a || !a.test) resume(true); render(); },
    help: help, siren: function () { if (siren) sirenOff(); else sirenOn("Help needed."); $("[data-a=siren]").textContent = siren ? "Stop the siren" : "Sound the siren"; },
    helpdone: function () { sirenOff(); $("#alert").innerHTML = ""; var r = help.rec; help.rec = null; if (r) what(r); else render(); },
    label: function (d) { var e = getEvent(d.id); if (e) { if (d.v === "no") e.ok = false; else { if (e.type !== d.v) e.was = e.was || e.type; e.type = d.v; e.ok = true; } save(); } closeSheet(); resume(); render(); },
    later: function () { closeSheet(); resume(); render(); },
    dropok: function () { clearTimeout(dropT); var e = live && getEvent(live.dropId); if (e) { e.ok = true; save(); } closeSheet(); resume(); },
    dropfell: function () { clearTimeout(dropT); var e = live && getEvent(live.dropId); closeSheet(); if (e) { e.was = "drop"; e.type = "fall"; e.ok = true; save(); } help(true); help.rec = null; resume(); },
    add: function () { entry(); }, edit: function (d) { entry(getEvent(d.id)); }, yes: function (d) { getEvent(d.id).ok = true; save(); render(); }, no: function (d) { getEvent(d.id).ok = false; save(); render(); }, more: function () { V.max = (V.max || 60) + 100; render(); },
    type: function (d, b) { form.type = d.v; b.parentNode.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); $("#fl").textContent = d.v === "spasm" ? "Where on your body?" : "Where were you?"; },
    saveentry: saveEntry, delentry: function (d, b) { if (b.textContent === "Delete") { b.textContent = "Tap again to delete"; return; } db.events = db.events.filter(function (e) { return e.id !== d.id; }); drop(d.id); save(); closeSheet(); render(); }, close: closeSheet,
    check: function (d) { checks[d.v] = !checks[d.v]; render(); if ([0, 1, 2, 3].every(function (i) { return checks[i]; })) { unlock(); say("Go ahead, slowly."); } }, recheck: function () { checks = {}; render(); },
    coach: startCoach, coachdone: function () { go(wheel() ? "transfer" : "home"); }, dizzy: function () { if (coach) clearInterval(coach.iv); coach = { s: "dizzy" }; addEvent({ type: "dizzy", note: "While getting up" }); say("Don't get up yet. Stay sitting or lie back down."); render(true); },
    sw: function (d) { S[d.v] = !S[d.v]; save(); if (d.v === "loc" && S.loc) locate(); render(); }, seg: function (d) { S[d.k] = /^\d+$/.test(d.v) ? +d.v : d.v; save(); render(); },
    test: function () { raise({}, "", true); }, exp: function (d) { exportIt(d.v); }, backup: backup, sendfile: function () { give.f(); closeSheet(); }, downfile: function () { give.d(); closeSheet(); },
    wipe: function () { sheet("<h2>Delete everything?</h2><p style='margin-top:8px'>This removes your log, recordings, and settings from this phone. It can't be undone.</p>" + btn("close", "Keep my data") + btn("wipeyes", "Delete everything", "l")); },
    wipeyes: function () { if (live) stop(); Promise.all([wipe("clips"), wipe("minutes")]).then(function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }); },
    install: function () { if (V.prompt) { V.prompt.prompt(); V.prompt = null; render(); } },
    shareapp: function () { shareText({ title: "FALL", text: "FALL watches for falls, leaning, and unsteady movement. It is a test version.", url: location.href.split(/[?#]/)[0] }); },
    sharereport: function () { var r = report(); shareText({ title: "FALL summary", text: "FALL summary for medical team\n" + r.range + "\n\n" + r.counts.map(function (c) { return c[0] + ": " + c[1]; }).join("\n") + (r.list.length ? "\n\n" + r.list.join("\n") : "") + "\n\n" + r.note }); },
    print: function () { window.print(); }
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-a]"); if (b) { if (ac && ac.state !== "running") ac.resume(); return A[b.dataset.a](b.dataset, b); }
    if (e.target.closest("#dark")) { $("#dark").innerHTML = '<h1 style="color:#fff">Unlock FALL?</h1><button class="btn y" style="width:100%" data-a="undark">Unlock</button><p>It locks again in 5 seconds.</p>'; setTimeout(function () { if ($("#dark").innerHTML) A.dark(); }, 5000); return; }
    if (e.target.id === "sheet" && !e.target.firstChild.dataset.keep) closeSheet();
  });
  A.undark = function () { $("#dark").innerHTML = ""; };
  document.addEventListener("input", function (e) { var k = e.target.dataset && e.target.dataset["in"]; if (k) { S[k] = e.target.value; save(); } });
  document.addEventListener("change", function (e) { if (e.target.id === "rest" && e.target.files[0]) restore(e.target.files[0]); });
  document.addEventListener("visibilitychange", function () {
    if (!live) { if (!document.hidden && /^(home|log)$/.test(view) && !busy()) render(); return; }
    if (document.hidden) { gone = Date.now(); if (S.full) fullChunk(); return; }
    askWake(); live.last = performance.now(); var ms = gone ? Date.now() - gone : 0; gone = 0; live.off += ms;
    if (ms > 4000 && !alertOn) { tone([[440, .25, .5]]); say("FALL was not watching."); if (!$("#sheet").innerHTML) sheet("<h2>FALL was not watching</h2><p style='margin-top:10px'>The screen was off or another app was open for " + (ms < 6e4 ? plural(Math.round(ms / 1000), "second") : plural(Math.round(ms / 6e4), "minute")) + ". It’s watching again now.</p>" + btn("close", "OK")); }
  });
  window.addEventListener("pagehide", function () { if (live && live.clips.length) live.clips.forEach(saveClip); });
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); V.prompt = e; if (view === "install") render(); });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () {});
  go(!S.agreed ? "welcome" : !S.mode ? (back = "first", "mode") : "home");
})();
