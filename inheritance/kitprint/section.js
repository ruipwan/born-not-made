/* The section, drawn in lines beside the 3D view: one cut through the head across the print, in millimeters, kept in step with the 3D timeline.
   Reads the same state as the 3D view (S from evalState), so both always show the same moment. Logical canvas 1000 x 1000. */
(function () {
  const cv = document.getElementById("sec"); if (!cv) return;
  const c = cv.getContext("2d"), W = 1000, H = 1000;
  const mono = getComputedStyle(document.documentElement).getPropertyValue("--mono") || "monospace";
  const serif = getComputedStyle(document.documentElement).getPropertyValue("--serif") || "Georgia";
  const ink = (a) => "rgba(236,235,230," + a + ")", GEL = (a) => "rgba(156,200,236," + a + ")", WARM = (a) => "rgba(227,179,106," + a + ")";
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (u) => { u = cl(u); return u * u * (3 - 2 * u); }, lp = (a, b, t) => a + (b - a) * t;
  // scale and frames
  const K = 6;                                   // px per mm in the main views
  const BX = 500, FLOOR = 840, GELZ = 40;        // bath centre, floor y, gel depth in mm
  const SHX = 265, SHY = 520;                    // shelf: pod centre x, pod bottom y
  const IN = { x: 530, y: 96, w: 440, h: 260, k: 30 };   // inset, 5x the main scale
  const B = 1.5, PITCH = 3.2, PW = 143, PODW = 78, PODH = 27, Z1 = 1.5, ZC = Z1 + .75 + PODH + .75, COVW = PODW + 18;
  const X = (mm) => BX + mm * K, Y = (z) => FLOOR - z * K;
  const N1 = Math.floor(PW / PITCH) + 1, N2 = Math.floor(COVW / PITCH) + 1;

  function txt(s, x, y, size, a, align, font, track) { c.save(); c.font = (size * 1.3) + "px " + (font || mono); c.textAlign = align || "left"; c.fillStyle = ink(a);
    if ("letterSpacing" in c) c.letterSpacing = (track ?? 1.4) + "px"; c.fillText(s, x, y); c.restore(); }
  function tag(s, x, y, ax, ay, a, align) { c.save(); c.strokeStyle = ink(.35 * a); c.lineWidth = 1; c.beginPath(); c.moveTo(ax, ay); c.lineTo(x + (align === "right" ? 6 : -6), y - 4); c.stroke();
    c.fillStyle = ink(.8 * a); c.beginPath(); c.arc(ax, ay, 2, 0, 7); c.fill(); c.restore(); txt(s, x, y, 11.5, .75 * a, align); }
  function bead(x, y, r, a, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill || ink(.85 * a); c.fill(); }

  // the pod in side section: plate, flat cell, module on carrier, the pumps behind (faint), the driver, silicone around
  function pod(cx, yb, k, a, lay, shell) {
    const x0 = cx - PODW / 2 * k, w = PODW * k, h = PODH * k;
    c.save(); c.globalAlpha = a;
    // plate, 74 x 1.5
    c.fillStyle = "#000"; c.strokeStyle = ink(.85); c.lineWidth = 1.3;
    const pl = (yb - 2 * k), drop = (1 - sm(lay)) * 60;
    c.strokeRect(cx - 37 * k, pl - 1.5 * k, 74 * k, 1.5 * k);
    const part = (xc, w, z0, h, al, dash, i) => { const dy = drop * (1 + (i % 3) * .5); c.save(); c.globalAlpha *= al; if (dash) c.setLineDash([4, 4]);
      c.fillStyle = "#050505"; c.strokeStyle = ink(.85); c.beginPath(); c.roundRect(cx + (xc - w / 2) * k, pl - 1.5 * k - (z0 + h) * k - dy, w * k, h * k, 2); c.fill(); c.stroke(); c.restore(); };
    part(-12, 42.6, 0, 22.7, .45, true, 0);          // water pumps, behind the cut
    part(15.5, 12, 0, 12, .45, true, 1);              // micro air pump, behind
    part(-8.5, 50, 0, 5, 1, false, 2);                // LiPo cell
    part(-8.5, 55, 6, 2, 1, false, 3);                // carrier
    part(-8.5, 40, 8, 4.7, 1, false, 4);              // Compute Module 5
    part(28, 18, 0, 4, 1, false, 5);                  // motor driver
    if (shell > 0) { c.globalAlpha = a * shell; c.fillStyle = "rgba(225,235,238,.07)"; c.strokeStyle = ink(.85); c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(x0, yb - h, w, h, 6 * k / K); c.fill(); c.stroke();
      c.save(); c.beginPath(); c.roundRect(x0, yb - h, w, h, 6); c.clip(); c.strokeStyle = ink(.08); c.lineWidth = 1;   // silicone hatch
      for (let yy = yb - h + 3; yy < yb; yy += 4) { c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + w, yy); c.stroke(); } c.restore(); }
    c.restore();
  }
  function needle(x, ytip, a) { c.save(); c.globalAlpha = a; c.strokeStyle = ink(.85); c.fillStyle = "#000"; c.lineWidth = 1.3;
    c.beginPath(); c.rect(x - 11 * K / 2, ytip - 80 * K / 2 - 10, 11 * K, 26 * K / 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x, ytip - 80 * K / 2 - 10 + 26 * K / 2); c.lineTo(x, ytip); c.lineWidth = 2; c.stroke(); c.restore(); }
  function pick(x, ytop, a) { c.save(); c.globalAlpha = a; c.strokeStyle = ink(.85); c.fillStyle = "#000"; c.lineWidth = 1.3;
    c.beginPath(); c.rect(x - 6 * K / 2, ytop - 150, 6 * K, 140); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 7.5 * K / 2 * 1.6, ytop); c.lineTo(x - 3 * K / 2, ytop - 10); c.lineTo(x + 3 * K / 2, ytop - 10); c.lineTo(x + 7.5 * K / 2 * 1.6, ytop); c.closePath(); c.fill(); c.stroke();
    c.restore(); txt("AIR, 35 KPA", x + 30, ytop - 60, 11, .6 * a); }

  function draw(S) {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const s = Math.min(w / W, h / H); c.setTransform(s, 0, 0, s, (w - W * s) / 2, (h - H * s) / 2);
    c.clearRect(-2000, -2000, 6000, 6000); c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    const k = S.k, f = S.f, si = S.si, at = (n) => ST.findIndex((x) => x.k === n), past = (n) => si > at(n);

    txt("SECTION, ONE LAYER", 30, 44, 12, .75); txt("LINES TO SCALE, 1 : 1 IN MM", 30, 64, 11, .45);
    // scale bar 10 mm
    c.strokeStyle = ink(.55); c.lineWidth = 1; c.beginPath(); c.moveTo(30, 86); c.lineTo(30 + 10 * K, 86); c.moveTo(30, 82); c.lineTo(30, 90); c.moveTo(30 + 10 * K, 82); c.lineTo(30 + 10 * K, 90); c.stroke(); txt("10 MM", 30 + 10 * K + 8, 90, 10.5, .5);

    // the bath
    const gelA = k === "done" ? 1 - sm(f * 1.6) : 1;
    c.fillStyle = GEL(.07 * gelA); c.fillRect(X(-75), Y(GELZ), 150 * K, GELZ * K);
    c.strokeStyle = GEL(.5 * gelA); c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 60; i++) { const xx = X(-75) + i * 150 * K / 60; c[i ? "lineTo" : "moveTo"](xx, Y(GELZ) + Math.sin(i * .9) * 1.2); } c.stroke();
    c.strokeStyle = ink(.75); c.lineWidth = 1.3; c.beginPath(); c.moveTo(X(-79), Y(GELZ + 6)); c.lineTo(X(-79), FLOOR + 6); c.lineTo(X(79), FLOOR + 6); c.lineTo(X(79), Y(GELZ + 6)); c.stroke();
    txt("HEAD, GEL, CARBOPOL", X(77), Y(GELZ + 10), 11.5, .7, "right"); txt("150 MM", X(77), FLOOR + 30, 11, .45, "right");

    // first layer: beads appear across the cut as the passes are laid
    const lift = k === "done" ? sm(clamp01((f - .35) / .5)) * 70 : 0;
    const n1 = Math.round(N1 * S.l1);
    for (let i = 0; i < n1; i++) bead(X(-PW / 2 + i * PITCH), Y(Z1) - lift, B / 2 * K, 1);
    // pod
    let pc, pb, onShelf = true;
    if (si < at("place")) { pc = SHX; pb = SHY; }
    else if (k === "place") { const g = [[SHX, SHY], [(SHX + BX) / 2, SHY], [BX, SHY], [BX, Y(Z1 + .75)]], u = f * 3, j = Math.min(2, Math.floor(u)), v = sm(u - j);
      pc = lp(g[j][0], g[j + 1][0], v); pb = lp(g[j][1], g[j + 1][1], v); onShelf = false; }
    else { pc = BX; pb = Y(Z1 + .75) - lift; onShelf = false; }
    if (si <= at("place")) { c.strokeStyle = ink(.6); c.lineWidth = 1.3; c.beginPath(); c.moveTo(SHX - 250, SHY + 2); c.lineTo(SHX + 250, SHY + 2); c.stroke();  }
    pod(pc, pb, K, 1, S.layout, S.shell);
    if (si < at("place")) { txt("TAIL, DRY", SHX - 234, SHY - 214, 11.5, .5); txt(S.shell > .5 ? "THE KIT, 78 X 98 X 27 MM" : S.layout > .5 ? "ONE PLATE, 74 X 94 MM" : "THE PARTS", SHX - 234, SHY - 194, 12, .8); }
    // second layer, held by the gel above the pod and past its edges
    const n2 = Math.round(N2 * S.l2);
    for (let i = 0; i < n2; i++) bead(X(-COVW / 2 + i * PITCH), Y(ZC) - lift, B / 2 * K, 1);
    // tools
    if (k === "print1" && S.l1 > 0) needle(X(-PW / 2 + Math.max(0, n1 - 1) * PITCH), Y(Z1), 1);
    if (k === "print2" && S.l2 > 0) needle(X(-COVW / 2 + Math.max(0, n2 - 1) * PITCH), Y(ZC), 1);
    if (k === "place") pick(pc, pb - PODH * K, 1);
    if (k === "print1") tag("FIRST LAYER, BEAD 1.5 MM", X(-60), Y(Z1) + 46, X(-62), Y(Z1) + 4, 1);
    if (si >= at("print2") && k !== "done") tag("LAYER OVER THE KIT, HELD BY THE GEL", X(-70), Y(ZC) - 60, X(-COVW / 2 + 1), Y(ZC) - 4, 1);
    if (k === "done") txt("OUT OF THE GEL WHOLE, NOTHING TO CUT AWAY", BX, Y(GELZ) - 40 - lift, 12, .85 * sm(f * 2), "center");

    // inset: 5x, what happens at one bead
    const I = IN; c.save(); c.strokeStyle = ink(.5); c.lineWidth = 1; c.strokeRect(I.x, I.y, I.w, I.h); c.beginPath(); c.rect(I.x, I.y, I.w, I.h); c.clip();
    c.fillStyle = "#000"; c.fillRect(I.x, I.y, I.w, I.h);
    const IB = I.y + I.h - 40, ix = (mm) => I.x + 60 + mm * I.k;      // inset floor, local mm from the left
    c.fillStyle = GEL(.08); c.fillRect(I.x, I.y + 52, I.w, I.h); c.strokeStyle = GEL(.45); c.beginPath(); c.moveTo(I.x, I.y + 52); c.lineTo(I.x + I.w, I.y + 52); c.stroke();
    let note = "", note2 = "";
    if (si <= at("pod")) {             // the kit, layer by layer
      const rows = [["SILICONE, 2 MM", 2], ["COMPUTE MODULE 5, 4.7 MM", 4.7], ["CARRIER", 2], ["LIPO CELL, 5 MM", 5], ["PLATE, 1.5 MM", 1.5]];
      c.fillStyle = "#000"; c.fillRect(I.x, I.y, I.w, I.h);
      let yy = I.y + 62; rows.forEach(([n, t], i) => { const hh = t * 9; const show = i === 0 ? S.shell : cl(S.layout * 5 - (4 - i)); c.save(); c.globalAlpha = show;
        c.strokeStyle = ink(.85); c.fillStyle = i === 0 ? "rgba(225,235,238,.08)" : "#060606"; c.beginPath(); c.rect(I.x + 30, yy, 200, hh); c.fill(); c.stroke(); c.restore();
        txt(n, I.x + 245, yy + hh / 2 + 5, 9.5, .75 * show); yy += hh + 8; });
      note = "THE KIT IN LAYERS, 10 X"; note2 = "the pumps beside them set the 27 mm";
    } else if (si >= at("print2")) {   // the top corner of the pod, and the layer laid over it and past its edge
      const ex = ix(5), ty = I.y + 170;
      c.fillStyle = "rgba(225,235,238,.08)"; c.strokeStyle = ink(.85); c.lineWidth = 1.4; c.beginPath(); c.roundRect(I.x - 30, ty, ex - I.x + 30, 400, 18); c.fill(); c.stroke();
      const n = k === "print2" ? Math.min(5, Math.floor(f * 12)) : 5;
      for (let i = 0; i < n; i++) bead(ix(-1.6 + i * PITCH), ty - B / 2 * I.k, B / 2 * I.k, 1);
      txt("POD", I.x + 20, ty + 40, 10.5, .5);
      note = "THE NEXT LAYER, LAID OVER THE EDGE"; note2 = "past the edge only the gel holds it";
    } else {
      const showN = k === "print1" ? Math.min(4, Math.floor(f * 14)) : 4;
      for (let i = 0; i < showN; i++) bead(ix(i * PITCH), IB, B / 2 * I.k, 1);
      if (k === "print1" && showN < 4) { const nx = ix(showN * PITCH); c.strokeStyle = ink(.85); c.lineWidth = 2; c.fillStyle = "#000";
        c.beginPath(); c.rect(nx - .8 * I.k / 2 * 1.6, I.y + 54, .8 * I.k * 1.6, IB - B / 2 * I.k - I.y - 54); c.fill(); c.stroke();
        c.strokeStyle = GEL(.35); c.setLineDash([3, 4]); c.beginPath(); c.moveTo(nx - 18, IB - 40); c.lineTo(nx - 18, I.y + 60); c.stroke(); c.setLineDash([]); }
      c.strokeStyle = ink(.5); c.lineWidth = 1; c.beginPath(); c.moveTo(ix(0), IB + 26); c.lineTo(ix(PITCH), IB + 26); c.stroke(); txt("3.2", ix(PITCH / 2), IB + 22, 10.5, .6, "center");
      if (si >= at("place")) {   // the pod pressed into the wet layer
        const sink = k === "place" ? sm(cl((f - .7) / .3)) : 1, cx0 = ix(1.3 * PITCH);
        c.save(); c.globalAlpha = sink; c.fillStyle = "rgba(225,235,238,.08)"; c.strokeStyle = ink(.85); c.lineWidth = 1.4;
        c.beginPath(); c.roundRect(cx0, IB - B / 2 * I.k + 3 - 300 - 150 * (1 - sink), 400, 300, 18); c.fill(); c.stroke(); c.restore();
        note = "THE POD PRESSED INTO THE WET LAYER"; note2 = "wet silicone on wet, one cure";
      } else { note = "ONE BEAD, 5 X"; note2 = "the gel closes behind the needle"; }
    }
    txt(note, I.x + 12, I.y + 22, 10.5, .9); txt(note2.toUpperCase(), I.x + 12, I.y + 42, 9.5, .55); c.restore();
  }
  function clamp01(x) { return cl(x); }
  window.SEC = { draw };
})();
