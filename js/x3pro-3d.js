(() => {
  'use strict';

  const SPEC = {
    phoneL: 157.49,
    phoneW: 75.25,
    phoneT: 8.79,
    phoneTotalCamT: 11.60,
    camProtrusion: 2.81,
    camIslandLen: 33.0,
    camIslandMarginTop: 6.2,
    camIslandSpanY: 63.0,
    camPlateauDepth: 1.85,

    x3MinPhone: 110.0,
    x3MaxPhone: 180.0,
    x3CollapsedW: 207.46,
    x3GripW: 48.73,
    x3Height: 93.27,
    x3DepthTotal: 57.38,
    x3MaxThick: 12.50,
    x3LeftRecessZ: -3.71,
    x3PadSize: 30.0,
    x3FanRadius: 27.0,
    x3FanDepth: 23.5,
    x3UsbcStickout: 6.2,
  };

  const state = {
    yaw: 0.42,
    pitch: 0.34,
    dist: 350,
    panX: 0,
    panY: 0,
    targetYaw: 0.42,
    targetPitch: 0.34,
    targetDist: 350,
    targetPanX: 0,
    targetPanY: 0,
    autoRotate: false,

    explode: 0,
    coolerOffset: 0,
    caseThick: 0,
    xray: false,
    showDims: true,
    coolerOn: true,
    showGrips: true,
    showThermal: false,
    showClearanceZone: false,
    phoneColor: 'black',
    fanAngle: 0,
  };

  const VIEWS = {
    front34:   { yaw: 0.38,  pitch: 0.32,  dist: 345, panX: 0,    panY: 0 },
    rear34:    { yaw: 2.68,  pitch: 0.28,  dist: 345, panX: 0,    panY: 0 },
    topCut:    { yaw: 0.0,   pitch: 1.52,  dist: 320, panX: 0,    panY: -4 },
    camZoom:   { yaw: -2.42, pitch: 0.24,  dist: 175, panX: -48,  panY: 2 },
    usbcZoom:  { yaw: -0.58, pitch: 0.32,  dist: 165, panX: 74,   panY: 0 },
    frontFlat: { yaw: 0.0,   pitch: 0.02,  dist: 370, panX: 0,    panY: 0 },
  };

  const M4 = {
    identity() {
      return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    },
    multiply(a, b) {
      const out = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          out[c*4 + r] =
            a[0*4 + r]*b[c*4 + 0] +
            a[1*4 + r]*b[c*4 + 1] +
            a[2*4 + r]*b[c*4 + 2] +
            a[3*4 + r]*b[c*4 + 3];
        }
      }
      return out;
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad / 2);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0,
      ]);
    },
    lookAt(eye, target, up) {
      const zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      const z0 = zx / len, z1 = zy / len, z2 = zz / len;
      let xx = up[1]*z2 - up[2]*z1, xy = up[2]*z0 - up[0]*z2, xz = up[0]*z1 - up[1]*z0;
      len = Math.hypot(xx, xy, xz) || 1;
      const x0 = xx / len, x1 = xy / len, x2 = xz / len;
      const y0 = z1*x2 - z2*x1, y1 = z2*x0 - z0*x2, y2 = z0*x1 - z1*x0;
      return new Float32Array([
        x0, y0, z0, 0,
        x1, y1, z1, 0,
        x2, y2, z2, 0,
        -(x0*eye[0] + x1*eye[1] + x2*eye[2]),
        -(y0*eye[0] + y1*eye[1] + y2*eye[2]),
        -(z0*eye[0] + z1*eye[1] + z2*eye[2]),
        1,
      ]);
    },
    translate(x, y, z) {
      const m = M4.identity();
      m[12] = x; m[13] = y; m[14] = z;
      return m;
    },
    scale(sx, sy, sz) {
      return new Float32Array([sx,0,0,0, 0,sy,0,0, 0,0,sz,0, 0,0,0,1]);
    },
    rotX(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
    },
    rotY(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
    },
    rotZ(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
    },
    compose(tx, ty, tz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      let m = M4.translate(tx, ty, tz);
      if (rz) m = M4.multiply(m, M4.rotZ(rz));
      if (ry) m = M4.multiply(m, M4.rotY(ry));
      if (rx) m = M4.multiply(m, M4.rotX(rx));
      if (sx !== 1 || sy !== 1 || sz !== 1) m = M4.multiply(m, M4.scale(sx, sy, sz));
      return m;
    },
    project(p, vp, w, h) {
      const x = vp[0]*p[0] + vp[4]*p[1] + vp[8]*p[2] + vp[12];
      const y = vp[1]*p[0] + vp[5]*p[1] + vp[9]*p[2] + vp[13];
      const z = vp[2]*p[0] + vp[6]*p[1] + vp[10]*p[2] + vp[14];
      const cw = vp[3]*p[0] + vp[7]*p[1] + vp[11]*p[2] + vp[15];
      if (cw <= 0.001) return null;
      return {
        x: (x / cw * 0.5 + 0.5) * w,
        y: (-y / cw * 0.5 + 0.5) * h,
        z: z / cw,
      };
    },
  };

  function createMeshData() {
    return { pos: [], norm: [], uv: [], idx: [] };
  }

  function pushQuad(m, p0, p1, p2, p3, n, uv0=[0,0], uv1=[1,0], uv2=[1,1], uv3=[0,1]) {
    const base = m.pos.length / 3;
    const pts = [p0, p1, p2, p3];
    const uvs = [uv0, uv1, uv2, uv3];
    for (let i = 0; i < 4; i++) {
      m.pos.push(pts[i][0], pts[i][1], pts[i][2]);
      m.norm.push(n[0], n[1], n[2]);
      m.uv.push(uvs[i][0], uvs[i][1]);
    }
    m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  function buildRoundedPrism(w, h, d, r, cornerSegs = 6, bevel = 0) {
    const m = createMeshData();
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const rad = Math.min(r, hw - 0.05, hh - 0.05);
    const bv = Math.min(bevel, hd * 0.42, rad * 0.6);

    const ring = [];
    const centers = [
      [hw - rad, hh - rad, 0, Math.PI / 2],
      [-hw + rad, hh - rad, Math.PI / 2, Math.PI],
      [-hw + rad, -hh + rad, Math.PI, Math.PI * 1.5],
      [hw - rad, -hh + rad, Math.PI * 1.5, Math.PI * 2],
    ];
    for (const [cx, cy, a0, a1] of centers) {
      for (let i = 0; i <= cornerSegs; i++) {
        const a = a0 + (a1 - a0) * (i / cornerSegs);
        const nx = Math.cos(a), ny = Math.sin(a);
        ring.push({ x: cx + rad * nx, y: cy + rad * ny, nx, ny });
      }
    }
    const N = ring.length;

    const layers = bv > 0.02
      ? [
          { z: hd,       inset: bv,  nz: 0.88, nr: 0.47 },
          { z: hd - bv,  inset: 0,   nz: 0.12, nr: 0.99 },
          { z: -hd + bv, inset: 0,   nz: -0.12, nr: 0.99 },
          { z: -hd,      inset: bv,  nz: -0.88, nr: 0.47 },
        ]
      : [
          { z: hd,  inset: 0, nz: 0, nr: 1 },
          { z: -hd, inset: 0, nz: 0, nr: 1 },
        ];

    const ringStart = [];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      ringStart.push(m.pos.length / 3);
      for (let i = 0; i < N; i++) {
        const p = ring[i];
        const px = p.x - p.nx * L.inset;
        const py = p.y - p.ny * L.inset;
        m.pos.push(px, py, L.z);
        m.norm.push(p.nx * L.nr, p.ny * L.nr, L.nz);
        m.uv.push(i / N, li / (layers.length - 1));
      }
    }
    for (let li = 0; li < layers.length - 1; li++) {
      const a0 = ringStart[li], b0 = ringStart[li + 1];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        m.idx.push(a0 + i, b0 + i, b0 + j, a0 + i, b0 + j, a0 + j);
      }
    }

    const fCenter = m.pos.length / 3;
    m.pos.push(0, 0, hd); m.norm.push(0, 0, 1); m.uv.push(0.5, 0.5);
    const fStart = m.pos.length / 3;
    for (let i = 0; i < N; i++) {
      const p = ring[i];
      const px = p.x - p.nx * bv, py = p.y - p.ny * bv;
      m.pos.push(px, py, hd);
      m.norm.push(0, 0, 1);
      m.uv.push(px / w + 0.5, 0.5 - py / h);
    }
    for (let i = 0; i < N; i++) {
      m.idx.push(fCenter, fStart + i, fStart + ((i + 1) % N));
    }

    const bCenter = m.pos.length / 3;
    m.pos.push(0, 0, -hd); m.norm.push(0, 0, -1); m.uv.push(0.5, 0.5);
    const bStart = m.pos.length / 3;
    for (let i = 0; i < N; i++) {
      const p = ring[i];
      const px = p.x - p.nx * bv, py = p.y - p.ny * bv;
      m.pos.push(px, py, -hd);
      m.norm.push(0, 0, -1);
      m.uv.push(0.5 - px / w, 0.5 - py / h);
    }
    for (let i = 0; i < N; i++) {
      m.idx.push(bCenter, bStart + ((i + 1) % N), bStart + i);
    }
    return m;
  }

  function buildCylinderZ(rTop, rBot, h, segs = 28, capped = true) {
    const m = createMeshData();
    const hh = h / 2;
    const dr = rBot - rTop;
    const slopeLen = Math.hypot(h, dr) || 1;
    const nr = h / slopeLen, nz = dr / slopeLen;

    const sTop = m.pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      m.pos.push(rTop * c, rTop * s, hh);
      m.norm.push(c * nr, s * nr, nz);
      m.uv.push(i / segs, 0);
      m.pos.push(rBot * c, rBot * s, -hh);
      m.norm.push(c * nr, s * nr, nz);
      m.uv.push(i / segs, 1);
    }
    for (let i = 0; i < segs; i++) {
      const k = sTop + i * 2;
      m.idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
    if (capped) {
      if (rTop > 0.001) {
        const cIdx = m.pos.length / 3;
        m.pos.push(0, 0, hh); m.norm.push(0, 0, 1); m.uv.push(0.5, 0.5);
        const start = m.pos.length / 3;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          m.pos.push(rTop * Math.cos(a), rTop * Math.sin(a), hh);
          m.norm.push(0, 0, 1);
          m.uv.push(0.5 + 0.5 * Math.cos(a), 0.5 - 0.5 * Math.sin(a));
        }
        for (let i = 0; i < segs; i++) {
          m.idx.push(cIdx, start + i, start + ((i + 1) % segs));
        }
      }
      if (rBot > 0.001) {
        const cIdx = m.pos.length / 3;
        m.pos.push(0, 0, -hh); m.norm.push(0, 0, -1); m.uv.push(0.5, 0.5);
        const start = m.pos.length / 3;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          m.pos.push(rBot * Math.cos(a), rBot * Math.sin(a), -hh);
          m.norm.push(0, 0, -1);
          m.uv.push(0.5 - 0.5 * Math.cos(a), 0.5 - 0.5 * Math.sin(a));
        }
        for (let i = 0; i < segs; i++) {
          m.idx.push(cIdx, start + ((i + 1) % segs), start + i);
        }
      }
    }
    return m;
  }

  function buildRingZ(rOuter, rInner, h, segs = 32) {
    const m = createMeshData();
    const hh = h / 2;
    const oStart = m.pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      m.pos.push(rOuter*c, rOuter*s, hh); m.norm.push(c, s, 0); m.uv.push(i/segs, 0);
      m.pos.push(rOuter*c, rOuter*s, -hh); m.norm.push(c, s, 0); m.uv.push(i/segs, 1);
    }
    for (let i = 0; i < segs; i++) {
      const k = oStart + i * 2;
      m.idx.push(k, k+1, k+3, k, k+3, k+2);
    }
    const iStart = m.pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      m.pos.push(rInner*c, rInner*s, hh); m.norm.push(-c, -s, 0); m.uv.push(i/segs, 0);
      m.pos.push(rInner*c, rInner*s, -hh); m.norm.push(-c, -s, 0); m.uv.push(i/segs, 1);
    }
    for (let i = 0; i < segs; i++) {
      const k = iStart + i * 2;
      m.idx.push(k, k+3, k+1, k, k+2, k+3);
    }
    for (const dir of [1, -1]) {
      const z = dir * hh;
      const cStart = m.pos.length / 3;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        m.pos.push(rOuter*c, rOuter*s, z); m.norm.push(0, 0, dir); m.uv.push(0.5+0.5*c, 0.5+0.5*s);
        m.pos.push(rInner*c, rInner*s, z); m.norm.push(0, 0, dir); m.uv.push(0.5+0.3*c, 0.5+0.3*s);
      }
      for (let i = 0; i < segs; i++) {
        const k = cStart + i * 2;
        if (dir > 0) m.idx.push(k, k+2, k+3, k, k+3, k+1);
        else m.idx.push(k, k+3, k+2, k, k+1, k+3);
      }
    }
    return m;
  }

  function buildPlaneZ(w, h, dir = 1) {
    const m = createMeshData();
    const hw = w / 2, hh = h / 2;
    if (dir > 0) {
      pushQuad(m, [-hw,-hh,0], [hw,-hh,0], [hw,hh,0], [-hw,hh,0], [0,0,1], [0,1],[1,1],[1,0],[0,0]);
    } else {
      pushQuad(m, [hw,-hh,0], [-hw,-hh,0], [-hw,hh,0], [hw,hh,0], [0,0,-1], [0,1],[1,1],[1,0],[0,0]);
    }
    return m;
  }

  function buildGripSwell(rx, ry, rz, segU = 18, segV = 14) {
    const m = createMeshData();
    for (let v = 0; v <= segV; v++) {
      const phi = (v / segV) * Math.PI;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let u = 0; u <= segU; u++) {
        const theta = (u / segU) * Math.PI;
        const st = Math.sin(theta), ct = Math.cos(theta);
        const taper = 1.0 - 0.22 * cp;
        const x = rx * sp * ct * taper;
        const y = ry * cp;
        const z = -rz * sp * st;
        const nx = (sp * ct) / rx, ny = cp / ry, nz = -(sp * st) / rz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        m.pos.push(x, y, z);
        m.norm.push(nx / nl, ny / nl, nz / nl);
        m.uv.push(u / segU, v / segV);
      }
    }
    const stride = segU + 1;
    for (let v = 0; v < segV; v++) {
      for (let u = 0; u < segU; u++) {
        const a = v * stride + u, b = a + stride;
        m.idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    return m;
  }

  function createCanvasTexture(gl, width, height, drawFn) {
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    const ctx = c.getContext('2d');
    drawFn(ctx, width, height);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  function makeScreenTexture(gl) {
    return createCanvasTexture(gl, 1024, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#070b18');
      g.addColorStop(0.5, '#0f1c38');
      g.addColorStop(1, '#180d2c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 2;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 24, h * 0.56);
        ctx.lineTo(w / 2 + i * 140, h);
        ctx.stroke();
      }
      for (let j = 1; j <= 6; j++) {
        const y = h * 0.56 + Math.pow(j / 6, 1.8) * (h * 0.44);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      const rad = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, 240);
      rad.addColorStop(0, 'rgba(34, 211, 238, 0.32)');
      rad.addColorStop(0.55, 'rgba(99, 102, 241, 0.14)');
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(42, 26, 290, 44, 12);
      ctx.roundRect(w - 312, 26, 270, 44, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('185 FPS · HyperRGB AMOLED', 60, 55);

      ctx.fillStyle = '#4ade80';
      ctx.textAlign = 'right';
      ctx.fillText('USB-C HID · X3 PRO', w - 60, 55);
      ctx.textAlign = 'left';

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 46px system-ui, sans-serif';
      ctx.fillText('POCO F9 PRO', w / 2, h * 0.46);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 22px ui-monospace, monospace';
      ctx.fillText('6.59"  ·  157.49 × 75.25 × 8.79 mm  ·  SD 8 Elite Gen 5', w / 2, h * 0.56);

      const hints = ['[L] MOVER', '[R] CÁMARA', '[A] SALTAR', '[RT] DISPARAR'];
      ctx.font = 'bold 18px ui-monospace, monospace';
      hints.forEach((txt, idx) => {
        const bx = 130 + idx * 250;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.beginPath(); ctx.roundRect(bx - 88, h - 72, 176, 38, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(txt, bx, h - 47);
      });

      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(32, h / 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
    });
  }

  function makeRearDecalTexture(gl, themeColor, thermalMode, coolerActive) {
    return createCanvasTexture(gl, 1024, 512, (ctx, w, h) => {
      const palettes = {
        black: { bg1: '#1c2028', bg2: '#14171d', text: 'rgba(226,232,240,0.52)' },
        white: { bg1: '#eef2f6', bg2: '#dde3eb', text: 'rgba(30,41,59,0.55)' },
        green: { bg1: '#9ce7c8', bg2: '#7bd4b2', text: 'rgba(15,52,40,0.60)' },
      };
      const p = palettes[themeColor] || palettes.black;
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, p.bg1);
      g.addColorStop(1, p.bg2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = themeColor === 'white' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.03)';
      for (let i = 0; i < 160; i += 6) {
        ctx.fillRect(0, i * 3.2, w, 1);
      }

      if (thermalMode) {
        const socU = 0.66 * w, socV = 0.44 * h;
        const heat = ctx.createRadialGradient(socU, socV, 18, socU, socV, 210);
        if (coolerActive) {
          heat.addColorStop(0, 'rgba(251, 146, 60, 0.58)');
          heat.addColorStop(0.55, 'rgba(250, 204, 21, 0.25)');
          heat.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          heat.addColorStop(0, 'rgba(239, 68, 68, 0.85)');
          heat.addColorStop(0.45, 'rgba(249, 115, 22, 0.52)');
          heat.addColorStop(0.85, 'rgba(250, 204, 21, 0.22)');
          heat.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = heat;
        ctx.fillRect(0, 0, w, h);

        if (coolerActive) {
          const padU = (0.5 - state.coolerOffset / SPEC.phoneL) * w;
          const cold = ctx.createRadialGradient(padU, h * 0.5, 24, padU, h * 0.5, 190);
          cold.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
          cold.addColorStop(0.5, 'rgba(14, 165, 233, 0.42)');
          cold.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cold;
          ctx.fillRect(0, 0, w, h);
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SoC SD 8 Elite Gen 5', socU, socV - 65);
        ctx.fillStyle = coolerActive ? '#bae6fd' : '#fecaca';
        ctx.fillText(coolerActive ? '~37 °C (Peltier ON)' : '~48 °C (Sin cooler)', socU, socV - 38);
      }

      ctx.save();
      ctx.translate(w * 0.14, h * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = p.text;
      ctx.font = '800 38px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('P O C O', 0, 12);
      ctx.restore();
    });
  }

  function makeIslandTexture(gl, themeColor) {
    return createCanvasTexture(gl, 512, 512, (ctx, w, h) => {
      const dark = themeColor === 'black';
      const g = ctx.createLinearGradient(0, 0, w, h);
      if (dark) {
        g.addColorStop(0, '#272c36'); g.addColorStop(1, '#191d24');
      } else if (themeColor === 'white') {
        g.addColorStop(0, '#d6dce5'); g.addColorStop(1, '#bcc6d4');
      } else {
        g.addColorStop(0, '#6ec5a4'); g.addColorStop(1, '#4ea989');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.16)';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      ctx.save();
      ctx.translate(w * 0.52, h * 0.78);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = dark ? 'rgba(226,232,240,0.75)' : 'rgba(15,23,42,0.75)';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('SOUND BY', 0, -14);
      ctx.font = '900 32px system-ui, sans-serif';
      ctx.fillText('BOSE', 0, 18);
      ctx.restore();

      ctx.save();
      ctx.translate(w * 0.24, h * 0.68);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = dark ? 'rgba(148,163,184,0.72)' : 'rgba(30,41,59,0.65)';
      ctx.font = '600 16px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('200MP · OIS', 0, 0);
      ctx.restore();
    });
  }

  const glCanvas = document.getElementById('gl-canvas');
  const hudCanvas = document.getElementById('hud-canvas');
  const hudCtx = hudCanvas.getContext('2d');
  const gl = glCanvas.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: false });

  if (!gl) {
    document.getElementById('viewport').innerHTML =
      '<div class="p-6 text-sm text-[var(--error)]">Tu navegador no soporta WebGL para la vista 3D interactiva.</div>';
    return;
  }

  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    uniform mat4 uModel;
    uniform mat3 uNormMat;
    uniform mat4 uVP;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec2 vUv;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNorm = normalize(uNormMat * aNorm);
      vUv = aUv;
      gl_Position = uVP * wp;
    }
  `;

  const FS_SRC = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec2 vUv;

    uniform vec4 uColor;
    uniform vec3 uCamPos;
    uniform float uShininess;
    uniform float uSpecStrength;
    uniform float uEmissive;
    uniform float uUseTex;
    uniform sampler2D uTex;
    uniform float uIsLight;

    void main() {
      vec3 N = normalize(vWorldNorm);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);

      vec4 base = uColor;
      if (uUseTex > 0.5) {
        vec4 t = texture2D(uTex, vUv);
        base = vec4(t.rgb * uColor.rgb, t.a * uColor.a);
      }

      vec3 L1 = normalize(vec3(0.55, 0.72, 0.85));
      vec3 L2 = normalize(vec3(-0.75, 0.25, -0.60));
      vec3 L3 = normalize(vec3(0.15, -0.85, 0.35));

      float d1 = max(dot(N, L1), 0.0);
      float d2 = max(dot(N, L2), 0.0);
      float d3 = max(dot(N, L3), 0.0);

      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);
      float s1 = pow(max(dot(N, H1), 0.0), uShininess) * uSpecStrength;
      float s2 = pow(max(dot(N, H2), 0.0), uShininess * 0.7) * uSpecStrength * 0.45;

      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.16;

      float amb = mix(0.28, 0.38, uIsLight);
      vec3 hemi = mix(vec3(0.75, 0.82, 0.92), vec3(1.0, 0.99, 0.97), N.y * 0.5 + 0.5);

      vec3 lit = base.rgb * (
        amb * hemi +
        d1 * vec3(0.86, 0.87, 0.90) +
        d2 * vec3(0.42, 0.48, 0.58) +
        d3 * vec3(0.20, 0.22, 0.26)
      ) + vec3(s1) + vec3(0.78, 0.90, 1.0) * (s2 + fresnel * uSpecStrength);

      lit = mix(lit, base.rgb * 1.15, uEmissive);
      gl_FragColor = vec4(lit, base.a);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS_SRC));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS_SRC));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog));
  }
  gl.useProgram(prog);

  const loc = {
    aPos: gl.getAttribLocation(prog, 'aPos'),
    aNorm: gl.getAttribLocation(prog, 'aNorm'),
    aUv: gl.getAttribLocation(prog, 'aUv'),
    uModel: gl.getUniformLocation(prog, 'uModel'),
    uNormMat: gl.getUniformLocation(prog, 'uNormMat'),
    uVP: gl.getUniformLocation(prog, 'uVP'),
    uColor: gl.getUniformLocation(prog, 'uColor'),
    uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
    uShininess: gl.getUniformLocation(prog, 'uShininess'),
    uSpecStrength: gl.getUniformLocation(prog, 'uSpecStrength'),
    uEmissive: gl.getUniformLocation(prog, 'uEmissive'),
    uUseTex: gl.getUniformLocation(prog, 'uUseTex'),
    uTex: gl.getUniformLocation(prog, 'uTex'),
    uIsLight: gl.getUniformLocation(prog, 'uIsLight'),
  };

  function uploadMesh(data) {
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.pos), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.norm), gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.uv), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.idx), gl.STATIC_DRAW);

    return { posBuf, normBuf, uvBuf, idxBuf, count: data.idx.length };
  }

  const MESH = {
    phoneBody:     uploadMesh(buildRoundedPrism(SPEC.phoneL, SPEC.phoneW, SPEC.phoneT, 9.2, 8, 1.1)),
    phoneScreen:   uploadMesh(buildPlaneZ(SPEC.phoneL - 5.2, SPEC.phoneW - 5.2, 1)),
    phoneBackDec:  uploadMesh(buildPlaneZ(SPEC.phoneL - 4.0, SPEC.phoneW - 4.0, -1)),
    camIsland:     uploadMesh(buildRoundedPrism(SPEC.camIslandLen, SPEC.camIslandSpanY, SPEC.camPlateauDepth, 6.5, 6, 0.55)),
    camIslandFace: uploadMesh(buildPlaneZ(SPEC.camIslandLen - 3.0, SPEC.camIslandSpanY - 3.0, -1)),
    lensOuter:     uploadMesh(buildRingZ(7.1, 5.4, 0.96, 28)),
    lensGlass:     uploadMesh(buildCylinderZ(5.5, 5.5, 0.55, 24)),
    lensSmallOut:  uploadMesh(buildRingZ(5.2, 3.8, 0.86, 24)),
    lensSmallGl:   uploadMesh(buildCylinderZ(3.9, 3.9, 0.50, 20)),
    flashPill:     uploadMesh(buildCylinderZ(2.2, 2.2, 0.4, 16)),
    sideBtnVol:    uploadMesh(buildRoundedPrism(20.0, 1.3, 2.6, 0.5, 3, 0.2)),
    sideBtnPwr:    uploadMesh(buildRoundedPrism(10.5, 1.3, 2.6, 0.5, 3, 0.2)),
    usbcHole:      uploadMesh(buildRoundedPrism(1.6, 9.0, 3.2, 1.2, 4, 0.1)),

    boxUnit:       uploadMesh(buildRoundedPrism(1, 1, 1, 0.12, 4, 0.04)),
    caseShell:     uploadMesh(buildRoundedPrism(SPEC.phoneL + 3.0, SPEC.phoneW + 3.0, 1.0, 10.5, 7, 0.3)),

    gripBody:      uploadMesh(buildRoundedPrism(SPEC.x3GripW, SPEC.x3Height, 25.0, 18.0, 8, 3.2)),
    gripSwell:     uploadMesh(buildGripSwell(21.5, 34.0, 22.0, 18, 12)),
    rubberPad:     uploadMesh(buildRoundedPrism(11.0, 68.0, 13.0, 3.0, 4, 0.8)),
    frontLip:      uploadMesh(buildRoundedPrism(5.2, 62.0, 2.4, 1.0, 3, 0.3)),
    shoulderBump:  uploadMesh(buildRoundedPrism(32.0, 7.5, 13.5, 3.2, 4, 1.2)),
    triggerBtn:    uploadMesh(buildRoundedPrism(24.0, 10.0, 11.0, 3.0, 4, 1.4)),

    stickWell:     uploadMesh(buildRingZ(10.4, 8.6, 1.8, 28)),
    stickShaft:    uploadMesh(buildCylinderZ(3.2, 3.6, 9.5, 18)),
    stickCap:      uploadMesh(buildCylinderZ(8.4, 7.6, 3.2, 26)),
    stickCapTop:   uploadMesh(buildRingZ(8.3, 6.2, 0.9, 26)),
    abxyBtn:       uploadMesh(buildCylinderZ(4.5, 4.7, 2.8, 22)),
    smallBtn:      uploadMesh(buildCylinderZ(2.5, 2.7, 1.8, 18)),
    dpadCrossH:    uploadMesh(buildRoundedPrism(18.5, 5.8, 2.8, 1.2, 3, 0.5)),
    dpadCrossV:    uploadMesh(buildRoundedPrism(5.8, 18.5, 2.8, 1.2, 3, 0.5)),
    dpadRing:      uploadMesh(buildCylinderZ(10.6, 11.0, 1.2, 24)),

    usbcPlug:      uploadMesh(buildRoundedPrism(SPEC.x3UsbcStickout, 8.3, 2.5, 0.9, 4, 0.2)),
    usbcBase:      uploadMesh(buildRoundedPrism(3.0, 12.2, 6.2, 1.5, 4, 0.4)),
    audioJack:     uploadMesh(buildRingZ(3.1, 1.9, 1.6, 20)),

    bridgeRail:    uploadMesh(buildRoundedPrism(1.0, 38.0, 5.4, 0.1, 2, 0.1)),
    leftBackFloor: uploadMesh(buildRoundedPrism(44.0, 74.0, 2.8, 5.0, 4, 0.4)),
    rightBackFloor:uploadMesh(buildRoundedPrism(42.0, 74.0, 2.8, 5.0, 4, 0.4)),
    peltierPad:    uploadMesh(buildRoundedPrism(SPEC.x3PadSize, SPEC.x3PadSize, 2.6, 4.0, 5, 0.4)),
    peltierBezel:  uploadMesh(buildRoundedPrism(36.0, 36.0, 4.2, 6.0, 5, 0.7)),
    fanShroud:     uploadMesh(buildRingZ(SPEC.x3FanRadius, 21.8, SPEC.x3FanDepth, 36)),
    fanBackPlate:  uploadMesh(buildCylinderZ(SPEC.x3FanRadius, SPEC.x3FanRadius - 1.2, 2.6, 36)),
    fanLedRing:    uploadMesh(buildRingZ(22.2, 19.8, 2.4, 32)),
    fanHub:        uploadMesh(buildCylinderZ(7.8, 8.2, 12.0, 22)),
    fanBlade:      uploadMesh(buildRoundedPrism(14.5, 5.2, 1.2, 1.4, 3, 0.2)),
    heatsinkFin:   uploadMesh(buildRoundedPrism(46.0, 1.1, 9.5, 0.2, 2, 0.1)),
  };

  let screenTex = makeScreenTexture(gl);
  let rearTex = makeRearDecalTexture(gl, state.phoneColor, state.showThermal, state.coolerOn);
  let islandTex = makeIslandTexture(gl, state.phoneColor);

  function rebuildDynamicTextures() {
    if (rearTex) gl.deleteTexture(rearTex);
    if (islandTex) gl.deleteTexture(islandTex);
    rearTex = makeRearDecalTexture(gl, state.phoneColor, state.showThermal, state.coolerOn);
    islandTex = makeIslandTexture(gl, state.phoneColor);
  }

  function computeFitMetrics() {
    const t = state.caseThick;
    const effLen = SPEC.phoneL + 2 * t;
    const effWidth = SPEC.phoneW + 2 * t;
    const caseFrontLip = t > 0 ? t * 0.35 : 0;
    const caseCamRim = t > 0 ? (0.25 + t * 0.35) : 0;
    const effBodyT = SPEC.phoneT + t + caseFrontLip;
    const effCamTotalT = SPEC.phoneTotalCamT + caseFrontLip + caseCamRim;

    const lenMargin = SPEC.x3MaxPhone - effLen;
    const camThicknessMargin = SPEC.x3MaxThick - effCamTotalT;

    const camInnerEdgeX = -SPEC.phoneL / 2 + SPEC.camIslandMarginTop + SPEC.camIslandLen + (t > 0 ? t : 0);
    const coolerHousingLeftX = state.coolerOffset - SPEC.x3FanRadius;
    const coolerPadLeftX = state.coolerOffset - SPEC.x3PadSize / 2;
    const coolerCamGap = coolerHousingLeftX - camInnerEdgeX;
    const padCamGap = coolerPadLeftX - camInnerEdgeX;

    const usbcMargin = 1.0 - t;
    const usbcStatus = t === 0 ? 'ok' : (t <= 0.85 ? 'warn' : 'fail');

    const lenStatus = (effLen >= SPEC.x3MinPhone && effLen <= SPEC.x3MaxPhone) ? 'ok' : 'fail';
    const thickStatus = camThicknessMargin >= 0.4 ? 'ok' : (camThicknessMargin >= 0.0 ? 'warn' : 'fail');
    const coolerStatus = (coolerCamGap < 0)
      ? 'fail'
      : (t > 0.5 ? 'warn' : (coolerCamGap < 3.0 ? 'warn' : 'ok'));

    const anyFail = [lenStatus, thickStatus, usbcStatus, coolerStatus].includes('fail');
    const anyWarn = [lenStatus, thickStatus, usbcStatus, coolerStatus].includes('warn');
    const overall = anyFail ? 'fail' : (anyWarn ? 'warn' : 'ok');

    return {
      effLen, effWidth, effBodyT, effCamTotalT, caseFrontLip, caseCamRim,
      totalAssembledW: effLen + SPEC.x3GripW * 2,
      stretchPct: ((effLen - SPEC.x3MinPhone) / (SPEC.x3MaxPhone - SPEC.x3MinPhone)) * 100,
      lenMargin, camThicknessMargin,
      camInnerEdgeX, coolerHousingLeftX, coolerCamGap, padCamGap,
      usbcMargin,
      lenStatus, thickStatus, usbcStatus, coolerStatus, overall,
    };
  }

  let lastVP = M4.identity();

  const _nm = new Float32Array(9);
  function drawItem(item, vp, camPos, isLight) {
    const m = item.mesh;
    const mo = item.model;
    const a00 = mo[0], a01 = mo[1], a02 = mo[2];
    const a10 = mo[4], a11 = mo[5], a12 = mo[6];
    const a20 = mo[8], a21 = mo[9], a22 = mo[10];
    _nm[0] = a11 * a22 - a12 * a21;
    _nm[1] = a12 * a20 - a10 * a22;
    _nm[2] = a10 * a21 - a11 * a20;
    _nm[3] = a21 * a02 - a22 * a01;
    _nm[4] = a22 * a00 - a20 * a02;
    _nm[5] = a20 * a01 - a21 * a00;
    _nm[6] = a01 * a12 - a02 * a11;
    _nm[7] = a02 * a10 - a00 * a12;
    _nm[8] = a00 * a11 - a01 * a10;

    gl.uniformMatrix4fv(loc.uModel, false, mo);
    gl.uniformMatrix3fv(loc.uNormMat, false, _nm);
    gl.uniformMatrix4fv(loc.uVP, false, vp);
    gl.uniform4fv(loc.uColor, item.color);
    gl.uniform3fv(loc.uCamPos, camPos);
    gl.uniform1f(loc.uShininess, item.shininess ?? 36.0);
    gl.uniform1f(loc.uSpecStrength, item.spec ?? 0.35);
    gl.uniform1f(loc.uEmissive, item.emissive ?? 0.0);
    gl.uniform1f(loc.uIsLight, isLight ? 1.0 : 0.0);

    if (item.tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, item.tex);
      gl.uniform1i(loc.uTex, 0);
      gl.uniform1f(loc.uUseTex, 1.0);
    } else {
      gl.uniform1f(loc.uUseTex, 0.0);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.normBuf);
    gl.enableVertexAttribArray(loc.aNorm);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  }

  function renderScene() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = glCanvas.getBoundingClientRect();
    const cw = Math.max(1, Math.floor(rect.width * dpr));
    const ch = Math.max(1, Math.floor(rect.height * dpr));
    if (glCanvas.width !== cw || glCanvas.height !== ch) {
      glCanvas.width = cw; glCanvas.height = ch;
      hudCanvas.width = cw; hudCanvas.height = ch;
    }

    const isLight = document.documentElement.classList.contains('light');
    gl.viewport(0, 0, cw, ch);
    if (isLight) gl.clearColor(0.945, 0.96, 0.98, 1.0);
    else gl.clearColor(0.065, 0.082, 0.115, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    const fit = computeFitMetrics();

    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
    const camPos = new Float32Array([
      state.panX + state.dist * cp * sy,
      state.panY + state.dist * sp,
      state.dist * cp * cy,
    ]);
    const target = [state.panX, state.panY, 0];
    const view = M4.lookAt(camPos, target, [0, 1, 0]);
    const proj = M4.perspective(38 * Math.PI / 180, cw / ch, 2.0, 2200.0);
    const vp = M4.multiply(proj, view);
    lastVP = vp;

    const opaque = [];
    const transparent = [];
    const push = (item) => {
      if (item.color[3] < 0.99) transparent.push(item);
      else opaque.push(item);
    };

    const ex = state.explode;
    const phoneZShift = ex * 52.0 + state.caseThick;
    const armExtraStretch = ex * 22.0;
    const coolerZShift = -ex * 16.0;

    const pZ0 = phoneZShift;
    const pZC = pZ0 + SPEC.phoneT / 2;
    const pFrontZ = pZ0 + SPEC.phoneT;

    const bayHalf = fit.effLen / 2 + armExtraStretch;
    const leftGripCX = -bayHalf - SPEC.x3GripW / 2;
    const rightGripCX = bayHalf + SPEC.x3GripW / 2;
    const gripZC = -3.8;

    const phoneColors = {
      black: { frame: [0.22, 0.24, 0.29, 1], island: [0.16, 0.18, 0.22, 1] },
      white: { frame: [0.80, 0.83, 0.87, 1], island: [0.76, 0.79, 0.84, 1] },
      green: { frame: [0.46, 0.74, 0.64, 1], island: [0.42, 0.68, 0.58, 1] },
    };
    const pc = phoneColors[state.phoneColor] || phoneColors.black;

    const shellAlpha = state.xray ? 0.30 : 1.0;
    const x3White = [0.91, 0.93, 0.96, shellAlpha];
    const x3Gray  = [0.20, 0.23, 0.28, state.xray ? 0.42 : 1.0];
    const x3Dark  = [0.13, 0.15, 0.19, 1.0];
    const x3Cyan  = [0.12, 0.76, 0.96, 1.0];
    const colAlert = [0.96, 0.24, 0.28, 0.82];

    push({
      mesh: MESH.phoneBody,
      model: M4.compose(0, 0, pZC),
      color: pc.frame,
      shininess: 68, spec: 0.55,
    });

    push({
      mesh: MESH.phoneScreen,
      model: M4.compose(0, 0, pFrontZ + 0.08),
      color: [1, 1, 1, 1],
      tex: screenTex,
      shininess: 110, spec: 0.70, emissive: 0.42,
    });

    push({
      mesh: MESH.phoneBackDec,
      model: M4.compose(0, 0, pZ0 - 0.08),
      color: [1, 1, 1, 1],
      tex: rearTex,
      shininess: 22, spec: 0.18, emissive: state.showThermal ? 0.35 : 0.0,
    });

    const camCX = -SPEC.phoneL / 2 + SPEC.camIslandMarginTop + SPEC.camIslandLen / 2;
    const camCollision = (fit.thickStatus === 'fail' || fit.coolerCamGap < 0);
    const camIslandZ = pZ0 - SPEC.camPlateauDepth / 2;

    push({
      mesh: MESH.camIsland,
      model: M4.compose(camCX, 0, camIslandZ),
      color: camCollision ? [0.95, 0.32, 0.32, 1] : pc.island,
      shininess: 60, spec: 0.48,
      emissive: camCollision ? 0.25 : 0,
    });

    push({
      mesh: MESH.camIslandFace,
      model: M4.compose(camCX, 0, pZ0 - SPEC.camPlateauDepth - 0.06),
      color: [1, 1, 1, 1],
      tex: islandTex,
      shininess: 35, spec: 0.25,
    });

    const lensZ = pZ0 - SPEC.camPlateauDepth - 0.48;
    const lenses = [
      { x: camCX - 6.8, y: 17.5, big: true },
      { x: camCX + 7.2, y: 17.5, big: true },
      { x: camCX - 6.8, y: 2.5,  big: false },
    ];
    for (const l of lenses) {
      push({
        mesh: l.big ? MESH.lensOuter : MESH.lensSmallOut,
        model: M4.compose(l.x, l.y, lensZ),
        color: camCollision ? [1.0, 0.35, 0.35, 1] : [0.32, 0.36, 0.42, 1],
        shininess: 95, spec: 0.85,
      });
      push({
        mesh: l.big ? MESH.lensGlass : MESH.lensSmallGl,
        model: M4.compose(l.x, l.y, lensZ - 0.12),
        color: [0.06, 0.09, 0.16, 1],
        shininess: 140, spec: 0.95,
      });
    }
    push({
      mesh: MESH.flashPill,
      model: M4.compose(camCX + 7.2, 2.5, pZ0 - SPEC.camPlateauDepth - 0.2),
      color: [0.96, 0.92, 0.78, 1],
      shininess: 40, spec: 0.3, emissive: 0.18,
    });

    push({
      mesh: MESH.sideBtnVol,
      model: M4.compose(-18.0, SPEC.phoneW / 2 + 0.55, pZC),
      color: pc.frame, shininess: 70, spec: 0.6,
    });
    push({
      mesh: MESH.sideBtnPwr,
      model: M4.compose(4.5, SPEC.phoneW / 2 + 0.55, pZC),
      color: pc.frame, shininess: 70, spec: 0.6,
    });

    push({
      mesh: MESH.usbcHole,
      model: M4.compose(SPEC.phoneL / 2 - 0.3, 0, pZC),
      color: [0.04, 0.05, 0.07, 1], shininess: 20, spec: 0.1,
    });

    if (state.caseThick > 0.01) {
      const ct = state.caseThick;
      const caseCol = fit.overall === 'fail'
        ? [0.95, 0.28, 0.32, 0.42]
        : [0.95, 0.72, 0.22, 0.38];
      push({
        mesh: MESH.caseShell,
        model: M4.compose(0, 0, pZ0 - ct / 2, 0, 0, 0,
          (SPEC.phoneL + 2 * ct) / (SPEC.phoneL + 3.0),
          (SPEC.phoneW + 2 * ct) / (SPEC.phoneW + 3.0),
          ct),
        color: caseCol, shininess: 28, spec: 0.25,
      });
      const wallD = SPEC.phoneT + ct + fit.caseFrontLip;
      const wallZ = pZ0 + (SPEC.phoneT + fit.caseFrontLip - ct) / 2;
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(0, SPEC.phoneW / 2 + ct / 2, wallZ, 0, 0, 0, SPEC.phoneL + 2 * ct, ct, wallD),
        color: caseCol, shininess: 24, spec: 0.2,
      });
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(0, -SPEC.phoneW / 2 - ct / 2, wallZ, 0, 0, 0, SPEC.phoneL + 2 * ct, ct, wallD),
        color: caseCol, shininess: 24, spec: 0.2,
      });
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(-SPEC.phoneL / 2 - ct / 2, 0, wallZ, 0, 0, 0, ct, SPEC.phoneW, wallD),
        color: caseCol, shininess: 24, spec: 0.2,
      });
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(SPEC.phoneL / 2 + ct / 2, 0, wallZ, 0, 0, 0, ct, SPEC.phoneW, wallD),
        color: fit.usbcStatus === 'fail' ? [0.98, 0.22, 0.26, 0.65] : caseCol,
        shininess: 24, spec: 0.2,
      });
      const camTipZ = pZ0 - SPEC.camProtrusion - fit.caseCamRim;
      const lipDepth = Math.max(0.6, (pZ0 - ct) - camTipZ);
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(camCX, 0, camTipZ + lipDepth / 2, 0, 0, 0,
          SPEC.camIslandLen + 3.2, SPEC.camIslandSpanY + 3.2, lipDepth),
        color: fit.thickStatus === 'fail' ? [0.98, 0.20, 0.24, 0.56] : caseCol,
        shininess: 30, spec: 0.25,
      });
    }

    push({
      mesh: MESH.gripBody,
      model: M4.compose(leftGripCX, 0, gripZC),
      color: x3White, shininess: 48, spec: 0.36,
    });
    push({
      mesh: MESH.gripBody,
      model: M4.compose(rightGripCX, 0, gripZC),
      color: x3White, shininess: 48, spec: 0.36,
    });

    if (state.showGrips) {
      push({
        mesh: MESH.gripSwell,
        model: M4.compose(leftGripCX - 5.0, -7.5, gripZC - 9.0, 0, 0, -0.14),
        color: x3Gray, shininess: 20, spec: 0.16,
      });
      push({
        mesh: MESH.gripSwell,
        model: M4.compose(rightGripCX + 5.0, -7.5, gripZC - 9.0, 0, 0, 0.14),
        color: x3Gray, shininess: 20, spec: 0.16,
      });
    }

    push({
      mesh: MESH.rubberPad,
      model: M4.compose(-bayHalf - 3.0, 0, 3.8),
      color: x3Gray, shininess: 14, spec: 0.12,
    });
    push({
      mesh: MESH.rubberPad,
      model: M4.compose(bayHalf + 3.0, 0, 3.8),
      color: x3Gray, shininess: 14, spec: 0.12,
    });
    push({
      mesh: MESH.frontLip,
      model: M4.compose(-bayHalf + 1.0, 0, 10.6),
      color: x3Gray, shininess: 22, spec: 0.18,
    });
    push({
      mesh: MESH.frontLip,
      model: M4.compose(bayHalf - 1.0, 0, 10.6),
      color: x3Gray, shininess: 22, spec: 0.18,
    });

    for (const side of [-1, 1]) {
      const gx = side < 0 ? leftGripCX : rightGripCX;
      push({
        mesh: MESH.shoulderBump,
        model: M4.compose(gx + side * 2.5, SPEC.x3Height / 2 + 2.0, gripZC + 3.5),
        color: x3Dark, shininess: 42, spec: 0.35,
      });
      push({
        mesh: MESH.triggerBtn,
        model: M4.compose(gx + side * 3.5, SPEC.x3Height / 2 + 2.4, gripZC - 9.0, -0.22),
        color: x3Gray, shininess: 35, spec: 0.28,
      });
    }

    const frontCtrlZ = gripZC + 12.6;
    const drawStick = (sx, sy) => {
      push({ mesh: MESH.stickWell, model: M4.compose(sx, sy, frontCtrlZ + 0.5), color: x3Cyan, shininess: 70, spec: 0.65, emissive: 0.15 });
      push({ mesh: MESH.stickShaft, model: M4.compose(sx, sy, frontCtrlZ + 4.8), color: x3Dark, shininess: 30, spec: 0.25 });
      push({ mesh: MESH.stickCap, model: M4.compose(sx, sy, frontCtrlZ + 10.2), color: [0.16, 0.18, 0.22, 1], shininess: 24, spec: 0.20 });
      push({ mesh: MESH.stickCapTop, model: M4.compose(sx, sy, frontCtrlZ + 11.7), color: [0.24, 0.27, 0.33, 1], shininess: 18, spec: 0.15 });
    };
    drawStick(leftGripCX + 1.5, 16.5);
    const dpx = leftGripCX + 4.0, dpy = -14.5;
    push({ mesh: MESH.dpadRing, model: M4.compose(dpx, dpy, frontCtrlZ + 0.6), color: [0.80, 0.83, 0.88, shellAlpha], shininess: 30, spec: 0.25 });
    push({ mesh: MESH.dpadCrossH, model: M4.compose(dpx, dpy, frontCtrlZ + 2.2), color: x3Dark, shininess: 48, spec: 0.38 });
    push({ mesh: MESH.dpadCrossV, model: M4.compose(dpx, dpy, frontCtrlZ + 2.2), color: x3Dark, shininess: 48, spec: 0.38 });
    push({ mesh: MESH.smallBtn, model: M4.compose(leftGripCX + 14.5, 32.0, frontCtrlZ + 1.0), color: x3Gray, shininess: 35, spec: 0.3 });
    push({ mesh: MESH.smallBtn, model: M4.compose(leftGripCX - 11.5, -28.0, frontCtrlZ + 1.0), color: x3Gray, shininess: 35, spec: 0.3 });

    const abxyCX = rightGripCX - 2.0, abxyCY = 16.0, abxyR = 11.2;
    const abxyOffsets = [
      { dx: 0, dy: -abxyR, col: [0.16, 0.19, 0.24, 1] },
      { dx: abxyR, dy: 0,  col: [0.16, 0.19, 0.24, 1] },
      { dx: -abxyR, dy: 0, col: [0.16, 0.19, 0.24, 1] },
      { dx: 0, dy: abxyR,  col: [0.16, 0.19, 0.24, 1] },
    ];
    for (const b of abxyOffsets) {
      push({ mesh: MESH.abxyBtn, model: M4.compose(abxyCX + b.dx, abxyCY + b.dy, frontCtrlZ + 1.6), color: b.col, shininess: 62, spec: 0.50 });
    }
    drawStick(rightGripCX - 3.5, -14.5);
    push({ mesh: MESH.smallBtn, model: M4.compose(rightGripCX - 14.5, 32.0, frontCtrlZ + 1.0), color: x3Gray, shininess: 35, spec: 0.3 });
    push({ mesh: MESH.smallBtn, model: M4.compose(rightGripCX - 14.5, -31.0, frontCtrlZ + 1.0), color: x3Cyan, shininess: 80, spec: 0.7, emissive: 0.45 });

    push({
      mesh: MESH.audioJack,
      model: M4.compose(rightGripCX - 11.0, -SPEC.x3Height / 2 - 0.5, gripZC + 2.0, Math.PI / 2),
      color: [0.14, 0.16, 0.20, 1], shininess: 60, spec: 0.5,
    });
    push({
      mesh: MESH.usbcHole,
      model: M4.compose(rightGripCX + 4.0, -SPEC.x3Height / 2 - 0.4, gripZC - 1.0, 0, 0, Math.PI / 2),
      color: [0.06, 0.07, 0.10, 1], shininess: 30, spec: 0.2,
    });

    const usbcZ = 4.45;
    const usbcCol = fit.usbcStatus === 'fail' ? [0.98, 0.24, 0.28, 1] : [0.76, 0.80, 0.86, 1];
    push({
      mesh: MESH.usbcBase,
      model: M4.compose(bayHalf - 0.6, 0, usbcZ),
      color: x3Dark, shininess: 30, spec: 0.25,
    });
    push({
      mesh: MESH.usbcPlug,
      model: M4.compose(bayHalf - SPEC.x3UsbcStickout / 2 - 0.5, 0, usbcZ),
      color: usbcCol, shininess: 100, spec: 0.85,
      emissive: fit.usbcStatus === 'fail' ? 0.3 : 0,
    });

    const bridgeSpan = bayHalf * 2 + 12.0;
    push({
      mesh: MESH.bridgeRail,
      model: M4.compose(0, 0, -7.2 + coolerZShift * 0.4, 0, 0, 0, bridgeSpan, 1, 1),
      color: [0.82, 0.85, 0.90, state.xray ? 0.22 : 1.0],
      shininess: 40, spec: 0.30,
    });

    push({
      mesh: MESH.leftBackFloor,
      model: M4.compose(-bayHalf + 21.0, 0, SPEC.x3LeftRecessZ - 1.4),
      color: fit.thickStatus === 'fail'
        ? [0.95, 0.26, 0.28, state.xray ? 0.35 : 0.92]
        : [0.76, 0.79, 0.85, state.xray ? 0.22 : 1.0],
      shininess: 24, spec: 0.18,
    });

    push({
      mesh: MESH.rightBackFloor,
      model: M4.compose(bayHalf - 20.0, 0, -2.0),
      color: [0.78, 0.81, 0.87, state.xray ? 0.22 : 1.0],
      shininess: 24, spec: 0.18,
    });

    const cx = state.coolerOffset;
    const coolerCrash = fit.coolerCamGap < 0;

    push({
      mesh: MESH.peltierPad,
      model: M4.compose(cx, 0, -1.3 + coolerZShift),
      color: coolerCrash
        ? [0.98, 0.25, 0.28, 1]
        : (state.coolerOn ? [0.22, 0.78, 0.98, 1] : [0.58, 0.64, 0.72, 1]),
      shininess: 85, spec: 0.72,
      emissive: state.coolerOn && !coolerCrash ? 0.22 : (coolerCrash ? 0.3 : 0),
    });

    push({
      mesh: MESH.peltierBezel,
      model: M4.compose(cx, 0, -4.2 + coolerZShift),
      color: coolerCrash ? colAlert : [0.24, 0.28, 0.34, state.xray ? 0.45 : 1.0],
      shininess: 40, spec: 0.35,
    });

    for (let i = -3; i <= 3; i++) {
      push({
        mesh: MESH.heatsinkFin,
        model: M4.compose(cx, i * 5.6, -11.5 + coolerZShift),
        color: [0.64, 0.69, 0.76, 1.0],
        shininess: 95, spec: 0.80,
      });
    }

    const fanCenterZ = -16.8 + coolerZShift;
    push({
      mesh: MESH.fanShroud,
      model: M4.compose(cx, 0, fanCenterZ),
      color: coolerCrash
        ? [0.96, 0.26, 0.28, 0.72]
        : [0.85, 0.90, 0.96, state.xray ? 0.32 : 0.76],
      shininess: 72, spec: 0.55,
    });

    push({
      mesh: MESH.fanLedRing,
      model: M4.compose(cx, 0, fanCenterZ - 9.0),
      color: state.coolerOn ? [0.16, 0.82, 1.0, 1.0] : [0.35, 0.40, 0.48, 1.0],
      shininess: 60, spec: 0.5,
      emissive: state.coolerOn ? 0.78 : 0.0,
    });

    push({
      mesh: MESH.fanHub,
      model: M4.compose(cx, 0, fanCenterZ - 3.5),
      color: x3Dark, shininess: 55, spec: 0.45,
    });
    for (let b = 0; b < 7; b++) {
      const ang = state.fanAngle + (b / 7) * Math.PI * 2;
      const bx = cx + Math.cos(ang) * 12.2;
      const by = Math.sin(ang) * 12.2;
      push({
        mesh: MESH.fanBlade,
        model: M4.compose(bx, by, fanCenterZ - 4.0, 0.38, 0, ang),
        color: state.coolerOn ? [0.30, 0.84, 0.98, 0.88] : [0.46, 0.52, 0.60, 0.88],
        shininess: 65, spec: 0.55,
        emissive: state.coolerOn ? 0.22 : 0,
      });
    }

    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI;
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(cx, 0, fanCenterZ - SPEC.x3FanDepth / 2 - 0.6, 0, 0, a, 47.0, 2.2, 1.4),
        color: [0.22, 0.25, 0.31, state.xray ? 0.35 : 0.92],
        shininess: 40, spec: 0.3,
      });
    }

    if (state.showClearanceZone) {
      const gapThick = Math.max(0.4, Math.abs(fit.camThicknessMargin));
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(camCX, 0, SPEC.x3LeftRecessZ + gapThick / 2, 0, 0, 0,
          SPEC.camIslandLen, SPEC.camIslandSpanY, gapThick),
        color: fit.thickStatus === 'fail' ? [0.98, 0.22, 0.26, 0.55] : [0.16, 0.84, 0.48, 0.42],
        emissive: 0.45,
      });
      const hGap = Math.max(0.8, Math.abs(fit.coolerCamGap));
      const midGapX = (fit.camInnerEdgeX + fit.coolerHousingLeftX) / 2;
      push({
        mesh: MESH.boxUnit,
        model: M4.compose(midGapX, 0, -5.0, 0, 0, 0, hGap, 50.0, 8.0),
        color: fit.coolerCamGap < 0 ? [0.98, 0.22, 0.26, 0.58] : [0.16, 0.84, 0.48, 0.36],
        emissive: 0.45,
      });
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    for (let i = 0; i < opaque.length; i++) {
      drawItem(opaque[i], vp, camPos, isLight);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    transparent.sort((a, b) => {
      const da = Math.hypot(a.model[12] - camPos[0], a.model[13] - camPos[1], a.model[14] - camPos[2]);
      const db = Math.hypot(b.model[12] - camPos[0], b.model[13] - camPos[1], b.model[14] - camPos[2]);
      return db - da;
    });
    for (let i = 0; i < transparent.length; i++) {
      drawItem(transparent[i], vp, camPos, isLight);
    }
    gl.depthMask(true);

    drawHudOverlay(vp, cw, ch, dpr, isLight, fit, bayHalf, pZ0, pFrontZ, camCX);
  }

  function drawHudOverlay(vp, cw, ch, dpr, isLight, fit, bayHalf, pZ0, pFrontZ, camCX) {
    hudCtx.clearRect(0, 0, cw, ch);
    if (!state.showDims) return;

    const cssW = cw / dpr, cssH = ch / dpr;
    hudCtx.save();
    hudCtx.scale(dpr, dpr);

    const colLine = isLight ? 'rgba(15, 23, 42, 0.52)' : 'rgba(226, 232, 240, 0.55)';
    const colBg   = isLight ? 'rgba(255, 255, 255, 0.90)' : 'rgba(15, 23, 42, 0.88)';
    const colText = isLight ? '#0f172a' : '#f1f5f9';
    const colOk   = isLight ? '#15803d' : '#4ade80';
    const colWarn = isLight ? '#b45309' : '#fbbf24';
    const colFail = isLight ? '#dc2626' : '#f87171';

    const statusColor = (s) => s === 'ok' ? colOk : (s === 'warn' ? colWarn : colFail);

    const proj = (p) => M4.project(p, vp, cssW, cssH);

    function drawDimLine(pA, pB, label, accentCol = colLine) {
      const a = proj(pA), b = proj(pB);
      if (!a || !b) return;
      const distPx = Math.hypot(b.x - a.x, b.y - a.y);
      if (distPx < 22) return;

      hudCtx.strokeStyle = accentCol;
      hudCtx.lineWidth = 1.4;
      hudCtx.setLineDash([4, 3]);
      hudCtx.beginPath();
      hudCtx.moveTo(a.x, a.y);
      hudCtx.lineTo(b.x, b.y);
      hudCtx.stroke();
      hudCtx.setLineDash([]);

      hudCtx.fillStyle = accentCol;
      for (const pt of [a, b]) {
        hudCtx.beginPath(); hudCtx.arc(pt.x, pt.y, 3, 0, Math.PI * 2); hudCtx.fill();
      }

      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      drawPill(mx, my, label, accentCol);
    }

    function drawCallout(p3d, offsetX, offsetY, label, accentCol) {
      const p = proj(p3d);
      if (!p) return;
      const tx = Math.max(70, Math.min(cssW - 70, p.x + offsetX));
      const ty = Math.max(44, Math.min(cssH - 26, p.y + offsetY));

      hudCtx.strokeStyle = accentCol;
      hudCtx.lineWidth = 1.4;
      hudCtx.beginPath();
      hudCtx.moveTo(p.x, p.y);
      hudCtx.lineTo(tx, ty);
      hudCtx.stroke();

      hudCtx.fillStyle = accentCol;
      hudCtx.beginPath(); hudCtx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); hudCtx.fill();
      drawPill(tx, ty, label, accentCol);
    }

    function drawPill(x, y, text, borderCol) {
      hudCtx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = hudCtx.measureText(text).width;
      const pw = tw + 14, ph = 22;
      const rx = Math.max(6, Math.min(cssW - pw - 6, x - pw / 2));
      const ry = Math.max(36, Math.min(cssH - ph - 6, y - ph / 2));

      hudCtx.fillStyle = colBg;
      hudCtx.beginPath();
      hudCtx.roundRect(rx, ry, pw, ph, 6);
      hudCtx.fill();
      hudCtx.strokeStyle = borderCol;
      hudCtx.lineWidth = 1.2;
      hudCtx.stroke();

      hudCtx.fillStyle = colText;
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'middle';
      hudCtx.fillText(text, rx + pw / 2, ry + ph / 2 + 0.5);
    }

    const lookingBack = Math.cos(state.yaw) < -0.15;
    const lookingTop  = state.pitch > 1.05;

    if (lookingTop) {
      drawDimLine(
        [-SPEC.phoneL / 2, SPEC.phoneW / 2 + 12, pFrontZ],
        [SPEC.phoneL / 2, SPEC.phoneW / 2 + 12, pFrontZ],
        `POCO F9 Pro: ${fit.effLen.toFixed(1)} mm (máx 180)`,
        statusColor(fit.lenStatus)
      );
      drawCallout(
        [camCX, 0, pZ0 - SPEC.camProtrusion - fit.caseCamRim],
        -24, -46,
        `Cámara: ${fit.effCamTotalT.toFixed(1)} / 12.5 mm`,
        statusColor(fit.thickStatus)
      );
      drawCallout(
        [state.coolerOffset, 0, -1.0],
        20, -48,
        `Peltier 900 mm² (${fit.coolerCamGap >= 0 ? '+' : ''}${fit.coolerCamGap.toFixed(1)} mm a cámara)`,
        statusColor(fit.coolerStatus)
      );
      drawCallout(
        [SPEC.phoneL / 2, 0, 4.4],
        46, 36,
        fit.usbcStatus === 'ok' ? 'USB-C: Encaje total' : (fit.usbcStatus === 'warn' ? 'USB-C: Justo' : 'USB-C: Bloqueado por funda'),
        statusColor(fit.usbcStatus)
      );
    } else if (lookingBack) {
      drawDimLine(
        [fit.camInnerEdgeX, 26, -6],
        [fit.coolerHousingLeftX, 26, -6],
        `Holgura cámara↔fan: ${fit.coolerCamGap.toFixed(1)} mm`,
        statusColor(fit.coolerStatus)
      );
      drawCallout(
        [camCX, -18, pZ0 - SPEC.camProtrusion],
        46, 42,
        `Isla + lentes: ${fit.effCamTotalT.toFixed(1)} mm (límite 12.5)`,
        statusColor(fit.thickStatus)
      );
      drawCallout(
        [state.coolerOffset, -28, -26],
        -48, 42,
        `Cooler Peltier 12W · Ø54 mm`,
        state.coolerOn ? '#38bdf8' : colLine
      );
    } else {
      drawDimLine(
        [-SPEC.phoneL / 2, SPEC.phoneW / 2 + 16, pFrontZ + 2],
        [SPEC.phoneL / 2, SPEC.phoneW / 2 + 16, pFrontZ + 2],
        `Celular: ${fit.effLen.toFixed(2)} mm (+${fit.lenMargin.toFixed(1)} mm margen)`,
        statusColor(fit.lenStatus)
      );
      drawDimLine(
        [-bayHalf - SPEC.x3GripW, -SPEC.x3Height / 2 - 14, 0],
        [bayHalf + SPEC.x3GripW, -SPEC.x3Height / 2 - 14, 0],
        `Ancho total ensamblado: ${fit.totalAssembledW.toFixed(1)} mm`,
        colLine
      );
      drawCallout(
        [bayHalf, 0, 5.0],
        42, -32,
        fit.usbcStatus === 'ok' ? 'USB-C 51° (Encaje OK)' : (fit.usbcStatus === 'warn' ? 'USB-C al límite' : 'USB-C obstruido'),
        statusColor(fit.usbcStatus)
      );
      drawCallout(
        [-10, SPEC.phoneW / 2 + 1.5, pFrontZ - 4],
        -15, -36,
        'Botones Vol/Encendido libres',
        colOk
      );
    }

    hudCtx.restore();
  }

  function updateUI() {
    const fit = computeFitMetrics();

    const badge = document.getElementById('global-verdict-badge');
    const dot = document.getElementById('global-verdict-dot');
    const text = document.getElementById('global-verdict-text');
    const banner = document.getElementById('collision-banner');

    if (fit.overall === 'ok') {
      dot.style.background = 'var(--success)';
      badge.style.color = 'var(--success)';
      badge.style.borderColor = 'var(--success)';
      text.textContent = 'ENCAJA BIEN · COMPATIBLE';
      banner.classList.add('hidden');
    } else if (fit.overall === 'warn') {
      dot.style.background = 'var(--warning)';
      badge.style.color = 'var(--warning)';
      badge.style.borderColor = 'var(--warning)';
      text.textContent = 'ENCAJA AL LÍMITE (PRECAUCIÓN)';
      banner.classList.remove('hidden');
      banner.style.background = 'var(--card)';
      banner.style.borderColor = 'var(--warning)';
      banner.style.color = 'var(--foreground)';
      banner.innerHTML = state.caseThick > 0
        ? `<strong>Aviso de funda (${state.caseThick} mm):</strong> El USB-C queda muy justo y el plástico de la funda aísla el enfriador Peltier. Úsalo sin funda para mejor ajuste.`
        : `<strong>Cooler muy cerca de la cámara:</strong> Quedan solo ${fit.coolerCamGap.toFixed(1)} mm entre la carcasa del ventilador y la isla de cámaras.`;
    } else {
      dot.style.background = 'var(--error)';
      badge.style.color = 'var(--error)';
      badge.style.borderColor = 'var(--error)';
      text.textContent = 'INTERFERENCIA DETECTADA';
      banner.classList.remove('hidden');
      banner.style.background = 'var(--card)';
      banner.style.borderColor = 'var(--error)';
      banner.style.color = 'var(--foreground)';
      const reasons = [];
      if (fit.thickStatus === 'fail') reasons.push(`grosor con cámara (${fit.effCamTotalT.toFixed(1)} mm) supera el tope de 12.5 mm`);
      if (fit.usbcStatus === 'fail') reasons.push(`la funda de ${state.caseThick} mm impide insertar el conector USB-C`);
      if (fit.coolerCamGap < 0) reasons.push(`el ventilador invade la isla de cámaras por ${Math.abs(fit.coolerCamGap).toFixed(1)} mm`);
      banner.innerHTML = `<strong>No encaja bien:</strong> ${reasons.join('; ')}.`;
    }

    document.getElementById('hud-total-width').textContent = `Ancho total: ${fit.totalAssembledW.toFixed(2)} mm`;
    document.getElementById('val-explode').textContent =
      state.explode < 0.02 ? '0% (Encajado)' : `${Math.round(state.explode * 100)}% (Despiece)`;
    document.getElementById('val-cooler').textContent =
      Math.abs(state.coolerOffset) < 0.1
        ? '0.0 mm (Centro)'
        : `${state.coolerOffset > 0 ? '+' : ''}${state.coolerOffset.toFixed(1)} mm (${state.coolerOffset < 0 ? 'hacia cámara' : 'hacia USB-C'})`;
    document.getElementById('val-case').textContent =
      state.caseThick === 0 ? 'Sin funda (0.0 mm)' : `Funda ${state.caseThick.toFixed(1)} mm`;

    const badgeTag = (st, okTxt, warnTxt, failTxt) => {
      const color = st === 'ok' ? 'var(--success)' : (st === 'warn' ? 'var(--warning)' : 'var(--error)');
      const label = st === 'ok' ? okTxt : (st === 'warn' ? warnTxt : failTxt);
      return `<span class="px-1.5 py-0.5 rounded font-semibold text-[11px]" style="color:${color};border:1px solid ${color}">${label}</span>`;
    };

    const items = [
      {
        name: 'Longitud telescópica',
        val: `${fit.effLen.toFixed(1)} / 180 mm (+${fit.lenMargin.toFixed(1)} mm)`,
        sub: `Extensión al ${fit.stretchPct.toFixed(0)}% del recorrido (110–180 mm)`,
        st: fit.lenStatus, ok: 'OK', warn: 'JUSTO', fail: 'EXCEDE',
      },
      {
        name: 'Grosor en isla de cámaras',
        val: `${fit.effCamTotalT.toFixed(1)} / 12.5 mm`,
        sub: fit.camThicknessMargin >= 0
          ? `Holgura libre en rebaje izquierdo: +${fit.camThicknessMargin.toFixed(2)} mm`
          : `Choca contra el rebaje por ${Math.abs(fit.camThicknessMargin).toFixed(2)} mm`,
        st: fit.thickStatus, ok: 'OK', warn: 'AL LÍMITE', fail: 'CHOCA',
      },
      {
        name: 'Conector USB-C derecho',
        val: state.caseThick === 0 ? 'Inserción directa' : `Barrera funda: ${state.caseThick.toFixed(1)} mm`,
        sub: fit.usbcStatus === 'ok'
          ? 'Puerto móvil 51° alinea a Z = 4.4 mm (centro exacto)'
          : (fit.usbcStatus === 'warn' ? 'Requiere recorte USB-C amplio en la funda' : 'El cuello corto del USB-C no alcanza a hacer clic'),
        st: fit.usbcStatus, ok: 'OK', warn: 'JUSTO', fail: 'BLOQUEADO',
      },
      {
        name: 'Cooler Peltier vs Cámaras',
        val: `Distancia: ${fit.coolerCamGap.toFixed(1)} mm`,
        sub: fit.coolerCamGap < 0
          ? 'La carcasa del ventilador monta sobre el módulo de cámaras'
          : (state.caseThick > 0.5
              ? 'Sin colisión, pero la funda bloquea la transferencia térmica'
              : 'Placa 30×30 mm libre del módulo de cámaras'),
        st: fit.coolerStatus, ok: 'OK', warn: 'REVISAR', fail: 'COLISIÓN',
      },
    ];

    document.getElementById('clearance-list').innerHTML = items.map(it => `
      <div class="p-2 rounded-lg bg-[var(--content)] border border-[var(--border)]">
        <div class="flex items-center justify-between gap-2">
          <span class="font-medium text-[var(--foreground)]">${it.name}</span>
          ${badgeTag(it.st, it.ok, it.warn, it.fail)}
        </div>
        <div class="font-mono tabular-nums text-[var(--foreground)] mt-0.5">${it.val}</div>
        <div class="text-[var(--muted-foreground)] mt-0.5">${it.sub}</div>
      </div>
    `).join('');
  }

  let dragging = false, dragMode = 'orbit', lastX = 0, lastY = 0;
  let pointers = new Map();
  let lastPinchDist = 0;

  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

  glCanvas.addEventListener('pointerdown', (e) => {
    glCanvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.autoRotate = false;
    document.getElementById('btn-autorotate').classList.remove('active');
    if (pointers.size === 1) {
      dragging = true;
      dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      lastX = e.clientX; lastY = e.clientY;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });

  glCanvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDist > 0) {
        state.targetDist = Math.max(125, Math.min(620, state.targetDist * (lastPinchDist / d)));
      }
      lastPinchDist = d;
      return;
    }

    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    if (dragMode === 'orbit') {
      state.targetYaw -= dx * 0.0085;
      state.targetPitch = Math.max(-1.45, Math.min(1.54, state.targetPitch + dy * 0.0075));
    } else {
      const panScale = state.dist * 0.0014;
      state.targetPanX = Math.max(-140, Math.min(140, state.targetPanX - dx * panScale * Math.cos(state.yaw)));
      state.targetPanY = Math.max(-90, Math.min(90, state.targetPanY + dy * panScale));
    }
  });

  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;
    if (pointers.size === 0) dragging = false;
  };
  glCanvas.addEventListener('pointerup', endPointer);
  glCanvas.addEventListener('pointercancel', endPointer);

  glCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.targetDist = Math.max(125, Math.min(620, state.targetDist * (1 + e.deltaY * 0.001)));
  }, { passive: false });

  glCanvas.addEventListener('dblclick', () => applyView('front34'));

  function applyView(key) {
    const v = VIEWS[key];
    if (!v) return;
    state.targetYaw = v.yaw;
    state.targetPitch = v.pitch;
    state.targetDist = v.dist;
    state.targetPanX = v.panX;
    state.targetPanY = v.panY;
    document.querySelectorAll('[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === key);
    });
  }

  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => applyView(btn.dataset.view));
  });

  document.getElementById('btn-reset-cam').addEventListener('click', () => applyView('front34'));
  document.getElementById('btn-autorotate').addEventListener('click', (e) => {
    state.autoRotate = !state.autoRotate;
    e.currentTarget.classList.toggle('active', state.autoRotate);
  });

  document.getElementById('toggle-xray').addEventListener('click', (e) => {
    state.xray = !state.xray;
    e.currentTarget.classList.toggle('active', state.xray);
  });
  document.getElementById('toggle-dims').addEventListener('click', (e) => {
    state.showDims = !state.showDims;
    e.currentTarget.classList.toggle('active', state.showDims);
  });

  document.getElementById('slider-explode').addEventListener('input', (e) => {
    state.explode = Number(e.target.value) / 100;
    updateUI();
  });

  document.getElementById('slider-cooler').addEventListener('input', (e) => {
    state.coolerOffset = Number(e.target.value);
    if (state.showThermal) rebuildDynamicTextures();
    updateUI();
  });

  document.querySelectorAll('#case-buttons [data-case]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.caseThick = Number(btn.dataset.case);
      document.querySelectorAll('#case-buttons [data-case]').forEach(b => b.classList.toggle('active', b === btn));
      updateUI();
    });
  });

  document.querySelectorAll('#color-buttons [data-color]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.phoneColor = btn.dataset.color;
      document.querySelectorAll('#color-buttons [data-color]').forEach(b => b.classList.toggle('active', b === btn));
      rebuildDynamicTextures();
    });
  });

  document.getElementById('chk-cooler').addEventListener('change', (e) => {
    state.coolerOn = e.target.checked;
    if (state.showThermal) rebuildDynamicTextures();
  });
  document.getElementById('chk-grips').addEventListener('change', (e) => {
    state.showGrips = e.target.checked;
  });
  document.getElementById('chk-thermal').addEventListener('change', (e) => {
    state.showThermal = e.target.checked;
    rebuildDynamicTextures();
    if (state.showThermal) applyView('rear34');
  });
  document.getElementById('chk-cutaway').addEventListener('change', (e) => {
    state.showClearanceZone = e.target.checked;
    if (state.showClearanceZone) {
      state.xray = true;
      document.getElementById('toggle-xray').classList.add('active');
    }
  });

  window.addEventListener('themechange', () => renderScene());

  let lastT = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (state.autoRotate) state.targetYaw += dt * 0.45;
    if (state.coolerOn) state.fanAngle += dt * 11.5;

    const ease = 1 - Math.exp(-10 * dt);
    state.yaw   += (state.targetYaw - state.yaw) * ease;
    state.pitch += (state.targetPitch - state.pitch) * ease;
    state.dist  += (state.targetDist - state.dist) * ease;
    state.panX  += (state.targetPanX - state.panX) * ease;
    state.panY  += (state.targetPanY - state.panY) * ease;

    renderScene();
    requestAnimationFrame(tick);
  }

  updateUI();
  requestAnimationFrame(tick);
})();
