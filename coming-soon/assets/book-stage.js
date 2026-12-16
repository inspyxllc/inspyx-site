/* Interactive 3D Architectural House Stage for Gablewalk booking pages (/book/<slug>).
   Zero external dependencies, CSP 'self' compliant, 60fps perspective-projected 3D mesh with
   real directional sunlight shading, drag/pointer orbit physics, time-of-day sun arc, and
   inspection-reactive 3D visual modes (Residential scan, 4-Point pins, Pool water caustics,
   Wind Mitigation streamlines, Reinspection ring, and Booked confetti celebration). */
(function () {
  'use strict';

  var reduced = false;
  try {
    reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* ignore */ }

  function vecSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vecCross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function vecDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vecNorm(a) {
    var l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function shadeHex(rgb, factor) {
    return 'rgb(' +
      clamp(Math.round(rgb[0] * factor), 0, 255) + ',' +
      clamp(Math.round(rgb[1] * factor), 0, 255) + ',' +
      clamp(Math.round(rgb[2] * factor), 0, 255) + ')';
  }

  function detectMode(serviceName) {
    var s = String(serviceName || '').toLowerCase();
    if (!s) return 'idle';
    if (/pool|spa/.test(s)) return 'pool';
    if (/wind|mitig/.test(s)) return 'wind';
    if (/4[- ]?point|four[- ]?point/.test(s)) return 'fourpoint';
    if (/re-?inspect/.test(s)) return 'reinspection';
    return 'residential';
  }

  function initStage(canvas, badgeEl) {
    if (!canvas || !canvas.getContext) return null;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var st = {
      mode: 'idle',
      hour: 10,
      targetHour: 10,
      poolAmt: 0,
      scanAmt: 0,
      yaw: -0.62,
      targetYaw: -0.62,
      pitch: 0.42,
      targetPitch: 0.42,
      dragging: false,
      dragX: 0,
      dragY: 0,
      pointerX: 0,
      pointerY: 0,
      t: 0,
      lastTs: 0,
      pulse: 0,
      confetti: [],
      visible: true,
    };

    var W = 400, H = 290, dpr = 1;
    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    resize();
    window.addEventListener('resize', resize);

    if (typeof IntersectionObserver === 'function') {
      try {
        var io = new IntersectionObserver(function (entries) {
          st.visible = entries.some(function (e) { return e.isIntersecting; });
        }, { threshold: 0.05 });
        io.observe(canvas);
      } catch (e) { /* ignore */ }
    }

    // Pointer / Touch drag-to-orbit + smooth hover parallax
    canvas.addEventListener('pointerdown', function (e) {
      st.dragging = true;
      st.dragX = e.clientX;
      st.dragY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    canvas.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        st.pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
        st.pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
      }
      if (!st.dragging) return;
      var dx = e.clientX - st.dragX;
      var dy = e.clientY - st.dragY;
      st.dragX = e.clientX;
      st.dragY = e.clientY;
      st.targetYaw -= dx * 0.01;
      st.targetPitch = clamp(st.targetPitch + dy * 0.007, 0.18, 0.85);
    });
    var endDrag = function () { st.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', function () {
      st.dragging = false;
      st.pointerX = 0;
      st.pointerY = 0;
    });

    // 3D rotation & perspective projection
    function rotPoint(p, yaw, pitch) {
      var cy = Math.cos(yaw), sy = Math.sin(yaw);
      var x1 = p[0] * cy - p[2] * sy;
      var z1 = p[0] * sy + p[2] * cy;
      var cp = Math.cos(pitch), sp = Math.sin(pitch);
      var y2 = p[1] * cp - z1 * sp;
      var z2 = p[1] * sp + z1 * cp;
      return [x1, y2, z2];
    }
    function project(p, yaw, pitch, cx, cy, scale) {
      var r = rotPoint(p, yaw, pitch);
      var camZ = 9.2;
      var f = scale * camZ / (camZ - r[2]);
      return { x: cx + r[0] * f, y: cy - r[1] * f, z: r[2], f: f };
    }

    // Helper: add a 3D box with 6 faces
    function pushBox(faces, x0, y0, z0, x1, y1, z1, rgb, opts) {
      opts = opts || {};
      var v = [
        [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
        [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
      ];
      var defs = [
        [v[4], v[5], v[6], v[7]], // +Z front
        [v[1], v[0], v[3], v[2]], // -Z back
        [v[5], v[1], v[2], v[6]], // +X right
        [v[0], v[4], v[7], v[3]], // -X left
        [v[3], v[7], v[6], v[2]], // +Y top
        [v[0], v[1], v[5], v[4]], // -Y bottom
      ];
      for (var i = 0; i < defs.length; i++) {
        if (i === 5 && !opts.bottom) continue;
        faces.push({ pts: defs[i], rgb: opts.topRgb && i === 4 ? opts.topRgb : rgb, stroke: opts.stroke, glow: opts.glow, zBias: opts.zBias || 0 });
      }
    }

    function updateBadge() {
      if (!badgeEl) return;
      var hr = Math.round(st.targetHour);
      var tod = hr < 11 ? 'MORNING LIGHT' : hr < 15 ? 'MIDDAY SUN' : 'GOLDEN HOUR';
      var map = {
        idle: 'LIVE 3D · ' + tod,
        residential: 'RESIDENTIAL SCAN · ' + tod,
        fourpoint: '4-POINT SYSTEMS · ' + tod,
        pool: 'POOL & SPA · ' + tod,
        wind: 'WIND FLOW · ' + tod,
        reinspection: 'VERIFY CHECK · ' + tod,
      };
      badgeEl.textContent = map[st.mode] || map.idle;
    }

    function drawFrame(dt) {
      st.t += dt;
      // Smooth transitions
      var k = Math.min(1, dt * 6);
      st.hour = lerp(st.hour, st.targetHour, Math.min(1, dt * 3.5));
      st.poolAmt = lerp(st.poolAmt, st.mode === 'pool' ? 1 : 0, Math.min(1, dt * 4.5));
      st.scanAmt = lerp(st.scanAmt, st.mode === 'residential' ? 1 : 0, Math.min(1, dt * 4.5));
      st.pulse = Math.max(0, st.pulse - dt * 1.4);

      if (!st.dragging && !reduced) {
        st.targetYaw += dt * 0.16;
      }
      var aimYaw = st.targetYaw + (st.dragging ? 0 : -st.pointerX * 0.18);
      var aimPitch = clamp(st.targetPitch + (st.dragging ? 0 : st.pointerY * 0.08), 0.16, 0.88);
      st.yaw = lerp(st.yaw, aimYaw, k);
      st.pitch = lerp(st.pitch, aimPitch, k);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Sky gradient shifts smoothly with selected appointment hour (8 AM -> 5 PM)
      var dayFrac = clamp((st.hour - 7.5) / 10, 0, 1);
      var skyTop, skyBot, sunCol, sunGlow;
      if (dayFrac < 0.35) {
        // Crisp morning sky
        skyTop = '#0C1220'; skyBot = '#1A2740'; sunCol = '#FDE68A'; sunGlow = 'rgba(253,224,71,0.22)';
      } else if (dayFrac < 0.72) {
        // High-noon crisp slate studio
        skyTop = '#0B1018'; skyBot = '#162231'; sunCol = '#FFFBEB'; sunGlow = 'rgba(56,189,248,0.20)';
      } else {
        // Golden hour twilight
        skyTop = '#14101B'; skyBot = '#2A1D29'; sunCol = '#FDBA74'; sunGlow = 'rgba(251,146,60,0.26)';
      }

      var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, skyTop);
      bgGrad.addColorStop(1, skyBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural grid dots in backdrop
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (var gx = 16; gx < W; gx += 26) {
        for (var gy = 16; gy < H; gy += 26) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      // Sun arc across sky
      var sunAngle = lerp(Math.PI * 0.85, Math.PI * 0.15, dayFrac);
      var sx = W * 0.5 + Math.cos(sunAngle) * (W * 0.36);
      var sy = H * 0.62 - Math.sin(sunAngle) * (H * 0.44);
      var sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 86);
      sg.addColorStop(0, sunGlow);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, 86, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = sunCol;
      ctx.beginPath();
      ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Directional 3D light vector from sun arc
      var lightDir = vecNorm([Math.cos(sunAngle) * 1.1, 0.85 + Math.sin(sunAngle) * 0.7, 0.65]);

      var cx = W * 0.5;
      var cy = H * 0.56;
      var scale = Math.min(W, H) * 0.205;
      var bob = reduced ? 0 : Math.sin(st.t * 1.7) * 0.055;
      var pulseLift = st.pulse * 0.14;
      var yOff = bob + pulseLift;

      // Ground blueprint measurement ring (projected ellipse)
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var ri = 0; ri <= 48; ri++) {
        var ang = (ri / 48) * Math.PI * 2;
        var rp = project([Math.cos(ang) * 2.55, -0.78 + yOff * 0.3, Math.sin(ang) * 2.55], st.yaw, st.pitch, cx, cy, scale);
        if (ri === 0) ctx.moveTo(rp.x, rp.y); else ctx.lineTo(rp.x, rp.y);
      }
      ctx.stroke();

      // Build 3D architectural house geometry
      var faces = [];
      // 1. Stone/turf plinth base
      pushBox(faces, -2.05, -0.76 + yOff, -1.65, 2.05, -0.58 + yOff, 1.65, [48, 56, 70], { topRgb: [56, 98, 78], stroke: 'rgba(255,255,255,0.08)' });
      // 2. Concrete foundation slab
      pushBox(faces, -1.48, -0.58 + yOff, -1.16, 1.48, -0.44 + yOff, 1.16, [130, 138, 148], { stroke: 'rgba(15,23,42,0.22)' });
      // 3. Main house walls (warm architectural alabaster)
      pushBox(faces, -1.36, -0.44 + yOff, -1.04, 1.36, 0.68 + yOff, 1.04, [242, 238, 229], { stroke: 'rgba(20,25,35,0.16)' });
      // 4. Front porch deck & entry step
      pushBox(faces, -0.62, -0.56 + yOff, 1.04, 0.62, -0.44 + yOff, 1.48, [168, 158, 144], { stroke: 'rgba(15,23,42,0.18)' });
      // Helper: flush architectural decal (door/window) on an outward wall — culled when wall faces away, sorted right on top of its host wall!
      function pushWallDecal(pts, outwardNormal, hostWallCenter, rgb, glow) {
        var rn = rotPoint(outwardNormal, st.yaw, st.pitch);
        if (rn[2] <= 0.05) return;
        var hz = rotPoint(hostWallCenter, st.yaw, st.pitch)[2];
        faces.push({ pts: pts, rgb: rgb, stroke: 'rgba(15,23,42,0.28)', glow: glow || null, forceZ: hz + 0.04 });
      }
      // 5. Architectural front door (walnut/charcoal) on +Z front wall
      pushWallDecal([[-0.22, -0.44 + yOff, 1.05], [0.22, -0.44 + yOff, 1.05], [0.22, 0.28 + yOff, 1.05], [-0.22, 0.28 + yOff, 1.05]], [0, 0, 1], [0, 0.12 + yOff, 1.04], [38, 43, 52]);

      // 6. Glowing windows (warm amber glow in golden hour, crisp sky blue in daylight)
      var winCol = dayFrac > 0.65 ? [253, 186, 116] : [186, 230, 253];
      var winGlow = dayFrac > 0.65 ? 'rgba(251,146,60,0.45)' : 'rgba(125,211,252,0.28)';
      // Front left & right windows (+Z)
      pushWallDecal([[-1.08, -0.06 + yOff, 1.05], [-0.54, -0.06 + yOff, 1.05], [-0.54, 0.36 + yOff, 1.05], [-1.08, 0.36 + yOff, 1.05]], [0, 0, 1], [0, 0.12 + yOff, 1.04], winCol, winGlow);
      pushWallDecal([[0.54, -0.06 + yOff, 1.05], [1.08, -0.06 + yOff, 1.05], [1.08, 0.36 + yOff, 1.05], [0.54, 0.36 + yOff, 1.05]], [0, 0, 1], [0, 0.12 + yOff, 1.04], winCol, winGlow);
      // Right-side windows (+X)
      pushWallDecal([[1.37, -0.04 + yOff, 0.08], [1.37, -0.04 + yOff, -0.52], [1.37, 0.38 + yOff, -0.52], [1.37, 0.38 + yOff, 0.08]], [1, 0, 0], [1.36, 0.12 + yOff, 0], winCol, winGlow);
      pushWallDecal([[1.37, -0.04 + yOff, 0.72], [1.37, -0.04 + yOff, 0.28], [1.37, 0.38 + yOff, 0.28], [1.37, 0.38 + yOff, 0.72]], [1, 0, 0], [1.36, 0.12 + yOff, 0], winCol, winGlow);
      // Left-side window (-X)
      pushWallDecal([[-1.37, -0.04 + yOff, -0.42], [-1.37, -0.04 + yOff, 0.42], [-1.37, 0.38 + yOff, 0.42], [-1.37, 0.38 + yOff, -0.42]], [-1, 0, 0], [-1.36, 0.12 + yOff, 0], winCol, winGlow);

      // 7. Pitched Gable Roof (charcoal architectural standing-seam metal)
      var rx = 1.54, rz = 1.22, ry0 = 0.65 + yOff, ridgeY = 1.52 + yOff;
      var roofRgb = [34, 40, 50];
      var gableRgb = [235, 230, 219];
      // Front & back gable triangles
      faces.push({ pts: [[-1.36, 0.68 + yOff, 1.04], [1.36, 0.68 + yOff, 1.04], [0, ridgeY - 0.04, 1.04]], rgb: gableRgb, stroke: 'rgba(20,25,35,0.16)' });
      faces.push({ pts: [[1.36, 0.68 + yOff, -1.04], [-1.36, 0.68 + yOff, -1.04], [0, ridgeY - 0.04, -1.04]], rgb: gableRgb, stroke: 'rgba(20,25,35,0.16)' });
      // Left & right sloped roof planes
      faces.push({ pts: [[-rx, ry0, -rz], [-rx, ry0, rz], [0, ridgeY, rz], [0, ridgeY, -rz]], rgb: roofRgb, stroke: 'rgba(255,255,255,0.16)' });
      faces.push({ pts: [[rx, ry0, rz], [rx, ry0, -rz], [0, ridgeY, -rz], [0, ridgeY, rz]], rgb: roofRgb, stroke: 'rgba(255,255,255,0.16)' });
      // Chimney
      pushBox(faces, 0.56, 0.92 + yOff, -0.58, 0.92, 1.62 + yOff, -0.22, [82, 88, 98], { topRgb: [45, 50, 58], stroke: 'rgba(255,255,255,0.12)' });

      // 8. Pool & Spa animated 3D side pool (slides out smoothly when Pool & Spa selected)
      if (st.poolAmt > 0.02) {
        var px0 = lerp(1.2, 1.62, st.poolAmt);
        var px1 = lerp(1.3, 2.75, st.poolAmt);
        var ripple = Math.sin(st.t * 4.5) * 0.02;
        pushBox(faces, px0 - 0.08, -0.74 + yOff, -0.88, px1 + 0.08, -0.57 + yOff, 0.88, [214, 210, 200], { stroke: 'rgba(15,23,42,0.15)' });
        faces.push({
          pts: [
            [px0, -0.55 + yOff + ripple, -0.76],
            [px1, -0.55 + yOff - ripple, -0.76],
            [px1, -0.55 + yOff + ripple, 0.76],
            [px0, -0.55 + yOff - ripple, 0.76],
          ],
          rgb: [34, 211, 238],
          stroke: 'rgba(255,255,255,0.45)',
          glow: 'rgba(34,211,238,0.4)',
        });
      }

      // Project & painter's sort all faces
      var drawList = [];
      for (var fi = 0; fi < faces.length; fi++) {
        var f = faces[fi];
        var rpts = [];
        var ppts = [];
        var zSum = 0;
        for (var pi = 0; pi < f.pts.length; pi++) {
          var rp3 = rotPoint(f.pts[pi], st.yaw, st.pitch);
          rpts.push(rp3);
          var pr = project(f.pts[pi], st.yaw, st.pitch, cx, cy, scale);
          ppts.push(pr);
          zSum += rp3[2];
        }
        // Normal & shading in rotated camera space
        var e1 = vecSub(rpts[1], rpts[0]);
        var e2 = vecSub(rpts[2], rpts[0]);
        var n = vecNorm(vecCross(e1, e2));
        // Backface check (allow double-sided for thin roof/water planes only if facing away? Keep outward normals visible)
        var lit = 0.52 + 0.56 * Math.max(0, Math.abs(vecDot(n, lightDir)));
        drawList.push({
          ppts: ppts,
          z: f.forceZ !== undefined ? f.forceZ : zSum / f.pts.length + (f.zBias || 0),
          fill: shadeHex(f.rgb, lit),
          stroke: f.stroke || 'rgba(15,23,42,0.12)',
          glow: f.glow || null,
        });
      }
      drawList.sort(function (a, b) { return a.z - b.z; });

      for (var di = 0; di < drawList.length; di++) {
        var item = drawList[di];
        ctx.beginPath();
        for (var k2 = 0; k2 < item.ppts.length; k2++) {
          if (k2 === 0) ctx.moveTo(item.ppts[k2].x, item.ppts[k2].y);
          else ctx.lineTo(item.ppts[k2].x, item.ppts[k2].y);
        }
        ctx.closePath();
        if (item.glow) {
          ctx.save();
          ctx.shadowColor = item.glow;
          ctx.shadowBlur = 12;
          ctx.fillStyle = item.fill;
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = item.fill;
          ctx.fill();
        }
        ctx.strokeStyle = item.stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // ---- MODE-SPECIFIC LIVE 3D OVERLAYS ----

      // Residential Inspection: Luminous 3D Laser Scan Plane + 5 System Nodes
      if (st.scanAmt > 0.05) {
        var scanY = -0.52 + ((Math.sin(st.t * 1.9) + 1) * 0.5) * 2.02 + yOff;
        var sp0 = project([-1.68, scanY, -1.32], st.yaw, st.pitch, cx, cy, scale);
        var sp1 = project([1.68, scanY, -1.32], st.yaw, st.pitch, cx, cy, scale);
        var sp2 = project([1.68, scanY, 1.32], st.yaw, st.pitch, cx, cy, scale);
        var sp3 = project([-1.68, scanY, 1.32], st.yaw, st.pitch, cx, cy, scale);
        ctx.save();
        ctx.globalAlpha = st.scanAmt;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sp0.x, sp0.y); ctx.lineTo(sp1.x, sp1.y); ctx.lineTo(sp2.x, sp2.y); ctx.lineTo(sp3.x, sp3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 4-Point Inspection: 4 Floating Blueprint System Pins
      if (st.mode === 'fourpoint') {
        var pins = [
          { p: [0, 1.48 + yOff, 0.2], tag: '01 ROOF', col: '#38BDF8' },
          { p: [1.38, 0.15 + yOff, 0.5], tag: '02 ELEC', col: '#FBBF24' },
          { p: [-1.38, -0.15 + yOff, 0.2], tag: '03 PLUMB', col: '#34D399' },
          { p: [0.8, 0.05 + yOff, -1.06], tag: '04 HVAC', col: '#F472B6' },
        ];
        for (var pj = 0; pj < pins.length; pj++) {
          var pin = pins[pj];
          var pp = project(pin.p, st.yaw, st.pitch, cx, cy, scale);
          var pulseR = 4 + Math.sin(st.t * 4 + pj) * 1.5;
          ctx.strokeStyle = pin.col;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(pp.x, pp.y, pulseR + 3, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = pin.col;
          ctx.beginPath(); ctx.arc(pp.x, pp.y, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          var tw = ctx.measureText(pin.tag).width + 10;
          ctx.fillStyle = 'rgba(12,16,24,0.86)';
          ctx.fillRect(pp.x + 8, pp.y - 10, tw, 18);
          ctx.strokeStyle = pin.col;
          ctx.lineWidth = 1;
          ctx.strokeRect(pp.x + 8, pp.y - 10, tw, 18);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(pin.tag, pp.x + 13, pp.y + 2.5);
        }
      }

      // Wind Mitigation: Animated 3D Aerodynamic Streamlines over the Gable Roof
      if (st.mode === 'wind') {
        for (var wi = 0; wi < 4; wi++) {
          var wz = -0.8 + wi * 0.54;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          var phase = (st.t * 1.8 + wi * 0.35) % 1;
          for (var s = 0; s <= 18; s++) {
            var u = s / 18;
            var wx = -2.4 + u * 4.8;
            var crest = Math.exp(-wx * wx * 0.65) * 1.25;
            var wy = 0.62 + crest + yOff + Math.sin(u * 6 - st.t * 6) * 0.05;
            var wp = project([wx, wy, wz], st.yaw, st.pitch, cx, cy, scale);
            if (s === 0) ctx.moveTo(wp.x, wp.y); else ctx.lineTo(wp.x, wp.y);
          }
          ctx.stroke();
          // Moving airflow spark along streamline
          var ax = -2.4 + phase * 4.8;
          var ay = 0.62 + Math.exp(-ax * ax * 0.65) * 1.25 + yOff;
          var ap = project([ax, ay, wz], st.yaw, st.pitch, cx, cy, scale);
          ctx.fillStyle = '#A7F3D0';
          ctx.beginPath(); ctx.arc(ap.x, ap.y, 3, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Reinspection: Golden Orbiting Verification Ring
      if (st.mode === 'reinspection') {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (var qi = 0; qi <= 40; qi++) {
          var qa = (qi / 40) * Math.PI * 2;
          var qp = project([Math.cos(qa) * 2.05, 0.35 + Math.sin(qa * 2 + st.t * 2) * 0.14 + yOff, Math.sin(qa) * 2.05], st.yaw, st.pitch, cx, cy, scale);
          if (qi === 0) ctx.moveTo(qp.x, qp.y); else ctx.lineTo(qp.x, qp.y);
        }
        ctx.stroke();
      }

      // Booked Confetti Burst
      if (st.confetti.length > 0) {
        for (var ci = st.confetti.length - 1; ci >= 0; ci--) {
          var c = st.confetti[ci];
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 260 * dt;
          c.rot += c.vr * dt;
          c.life -= dt;
          if (c.life <= 0) { st.confetti.splice(ci, 1); continue; }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.globalAlpha = clamp(c.life, 0, 1);
          ctx.fillStyle = c.col;
          ctx.fillRect(-4, -2.5, 8, 5);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    function loop(ts) {
      if (!st.lastTs) st.lastTs = ts;
      var dt = Math.min(0.05, (ts - st.lastTs) / 1000);
      st.lastTs = ts;
      if (st.visible && !document.hidden) {
        drawFrame(dt);
      }
      window.requestAnimationFrame(loop);
    }
    updateBadge();
    drawFrame(0.016);
    window.requestAnimationFrame(loop);

    return {
      setState: function (patch) {
        if (!patch) return;
        if (typeof patch.hour === 'number' && !isNaN(patch.hour)) {
          st.targetHour = clamp(patch.hour, 7.5, 17.5);
        }
        if (patch.serviceName !== undefined) {
          var nextMode = detectMode(patch.serviceName);
          if (nextMode !== st.mode) {
            st.mode = nextMode;
            st.pulse = 1;
          }
        }
        if (patch.pulse) st.pulse = 1;
        updateBadge();
      },
      celebrate: function () {
        st.pulse = 1.4;
        var cols = ['#38BDF8', '#34D399', '#FBBF24', '#F472B6', '#FFFFFF'];
        for (var i = 0; i < 42; i++) {
          var ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
          var spd = 120 + Math.random() * 210;
          st.confetti.push({
            x: W * 0.5, y: H * 0.48,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40,
            rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
            col: cols[i % cols.length], life: 1.5 + Math.random() * 0.8,
          });
        }
      },
    };
  }

  window.GablewalkBookStage = { init: initStage };
})();
