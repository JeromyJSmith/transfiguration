// The sleeve engraving uses a 1402 × 1122 coordinate system. The clock is
// the current recording, so a seek can redraw a life stage without a simulation reset.
(function () {
  "use strict";
  const TAU = Math.PI * 2,
    width = 1402,
    height = 1122;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function ease(a, b, t) {
    const s = clamp((t - a) / (b - a));
    return s * s * (3 - 2 * s);
  }
  const random = (i) => {
    const x = Math.sin(i * 137.35 + 54.291) * 11827.3;
    return x - Math.floor(x);
  };
  const dark = "#271207",
    paper = "#ffe4ae",
    ochre = "#bd7431";
  const plants = [
    {
      x: 364,
      y: 730,
      root: 417,
      soil: 984,
      r: 166,
      d: 38,
      h: 162,
      neck: 34,
      tilt: -0.145,
      delay: 0.034,
      mask: "M182 707 Q240 549 360 554 Q510 573 544 709 L523 756 L434 780 L466 812 L443 824 L493 943 L468 991 L373 990 L348 942 L340 830 L299 832 L321 786 L213 791 Z",
    },
    {
      x: 1034,
      y: 755,
      root: 972,
      soil: 968,
      r: 156,
      d: 39,
      h: 132,
      neck: 31,
      tilt: 0.24,
      delay: 0.067,
      mask: "M869 714 Q922 596 1086 614 Q1206 657 1196 805 L1161 823 L1069 811 L1081 865 L1057 867 L1026 974 L901 979 L961 838 L945 823 L988 779 L883 751 Z",
    },
    {
      x: 736,
      y: 539,
      root: 717,
      soil: 978,
      r: 321,
      d: 105,
      h: 273,
      neck: 49,
      tilt: 0.012,
      delay: 0,
      mask: "M399 517 Q432 341 666 262 Q741 235 848 277 Q1046 364 1070 533 L1047 587 L935 640 L803 657 L838 730 L789 755 L821 941 L791 989 L638 993 L607 932 L655 745 L609 723 L652 650 L547 643 L470 610 L402 559 Z",
    },
  ].map((p) => ({ ...p, mask: new Path2D(p.mask) }));
  const stars = [
    [303, 276, 69],
    [166, 429, 78],
    [132, 627, 46],
    [1201, 287, 70],
    [1294, 465, 76],
    [1239, 640, 46],
  ];
  const ground = new Path2D(
    "M60 806 L229 815 L347 863 L349 929 L388 964 L409 949 L436 977 L467 949 L489 936 L483 790 L548 783 L547 714 L616 771 L623 880 L660 948 L685 924 L684 969 L712 946 L736 974 L780 970 L811 964 L809 834 L876 738 L934 841 L929 925 L964 908 L955 941 L990 921 L969 951 L1027 928 L1102 826 L1305 795 L1342 1102 L55 1102 Z",
  );
  const rays = new Path2D(
    "M220 530 L240 373 L397 363 L390 170 L290 38 L780 -10 L1144 61 L1138 240 L1086 294 L1080 345 L1187 356 L1223 565 L1148 599 L1065 560 L1069 485 L1003 383 L942 323 L841 267 L746 245 L632 262 L487 366 L407 471 Z",
  );

  function oval(ctx, x, y, rx, ry, color, tilt = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(ctx, color, w) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function engraving(ctx, plate, path, opacity = 1) {
    if (opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.clip(path);
    ctx.drawImage(plate, 0, 0, width, height);
    ctx.restore();
  }

  // Tapered stipe with a bulb at the soil line. Fibers follow the bend of
  // the stem. The partial veil separates from the rim as the underside opens.
  function stipe(ctx, p, topX, topY, thickness, opening) {
    const length = p.soil - topY;
    if (length < 2) return;
    const center = (t) => mix(topX, p.root, t) + Math.sin(t * Math.PI) * (p.root - topX) * -0.12;
    const radius = (t) => thickness * (0.87 + 0.37 * t + 0.48 * Math.exp(-((t - 0.84) ** 2) / 0.031));
    const locate = (t, side) => [center(t) + side * radius(t), topY + t * length];
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) ctx.lineTo(...locate(i / 28, -1));
    for (let i = 28; i >= 0; i--) ctx.lineTo(...locate(i / 28, 1));
    ctx.closePath();
    ctx.fillStyle = paper;
    ctx.fill();
    line(ctx, dark, 5);
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 49; i++) {
      const side = Math.sin((i / 48 - 0.5) * Math.PI);
      const darkSide = Math.abs(side);
      ctx.beginPath();
      for (let j = 0; j <= 28; j++) {
        const y = j / 28;
        const point = locate(y, side + Math.sin(y * 13 + i * 3) * 0.018);
        if (random(i * 80 + j) > 0.29 + darkSide * 0.65) ctx.moveTo(...point);
        else ctx.lineTo(...point);
      }
      line(ctx, side > 0 ? "#542a12" : "#944e1f", 0.85 + darkSide * 1.5);
    }
    const shade = ctx.createLinearGradient(0, topY, 0, p.soil);
    shade.addColorStop(0, "#351603d9");
    shade.addColorStop(0.3, "#67360d17");
    shade.addColorStop(0.72, "#bd7e2800");
    shade.addColorStop(1, "#5628049c");
    ctx.fillStyle = shade;
    ctx.fillRect(0, topY, width, length);
    ctx.restore();
    if (opening < 0.04) return;
    const bottom = 0.21 + opening * 0.17;
    ctx.save();
    ctx.translate(center(bottom), topY + bottom * length);
    const r = thickness * (1 + opening * 0.82);
    ctx.beginPath();
    ctx.moveTo(center(0.06) - center(bottom) - thickness, -length * (bottom - 0.06));
    for (let i = 0; i <= 28; i++) {
      const u = i / 14 - 1;
      ctx.lineTo(r * u, (0.1 * Math.cos(3 * Math.PI * u) + 0.17 * u * u) * r);
    }
    ctx.lineTo(center(0.06) - center(bottom) + thickness, -length * (bottom - 0.06));
    ctx.closePath();
    ctx.fillStyle = paper;
    ctx.fill();
    line(ctx, dark, 3);
    for (let i = -13; i < 14; i++) {
      const u = i / 14;
      ctx.beginPath();
      ctx.moveTo(center(0.06) - center(bottom) + u * thickness, -length * (bottom - 0.06));
      ctx.quadraticCurveTo(
        u * thickness,
        -r * 0.26,
        u * r,
        r * (0.1 * Math.cos(3 * Math.PI * u) + 0.17 * u * u) - 4,
      );
      line(ctx, ochre, 1.7);
    }
    ctx.restore();
  }

  // Meridional sections of a young domed cap. Its width, curvature, exposed
  // gill surface and veil all develop on different schedules.
  function sprout(ctx, p, age, ink) {
    const pin = ease(-0.031, 0.052, age);
    if (pin <= 0) return;
    const rise = ease(0.018, 0.289, age),
      opening = ease(0.136, 0.333, age);
    const capGrowth = ease(0.01, 0.3, age);
    const sx = mix(p.root, p.x, rise),
      sy = p.soil - 44 * pin - (p.soil - p.y - 44) * rise;
    const r = p.r * (0.087 * pin + 0.35 * capGrowth + 0.563 * opening);
    const h = p.h * (0.16 * pin + 0.77 * capGrowth + 0.07 * opening);
    const gillDepth = p.d * opening;
    const thickness = p.neck * (0.22 * pin + 0.78 * rise);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(p.tilt * rise);
    if (gillDepth > 1) {
      oval(ctx, 0, 0, r, gillDepth, dark);
      for (let i = 0; i < 136; i++) {
        const phi = ((i + 0.12 * random(i)) * TAU) / 136;
        const c = Math.cos(phi),
          s = Math.sin(phi);
        const inner = (0.48 * thickness) / r;
        ctx.beginPath();
        ctx.moveTo(c * thickness, s * gillDepth * inner);
        ctx.quadraticCurveTo(c * r * 0.57, s * gillDepth * 0.78, c * r * 0.987, s * gillDepth * 0.98);
        line(ctx, i % 5 === 0 ? ochre : paper, Math.max(1, 0.014 * r * (0.72 + random(i) * 0.56)));
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(c * r * 0.994, s * gillDepth * 0.97);
          ctx.quadraticCurveTo(c * r * 0.6, s * gillDepth * 0.78, c * thickness, s * gillDepth * 0.12);
          line(ctx, "#4c240cdc", Math.max(1, r * 0.005));
        }
      }
    }
    ctx.restore();
    stipe(ctx, p, sx, sy, thickness, opening);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(p.tilt * rise);
    const roundness = 0.78 - 0.23 * opening;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.bezierCurveTo(-r, -h * roundness, -r * 0.57, -h, 0, -h);
    ctx.bezierCurveTo(r * 0.57, -h, r, -h * roundness, r, 0);
    ctx.bezierCurveTo(r * 0.94, -gillDepth * 1.34, -r * 0.94, -gillDepth * 1.34, -r, 0);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    line(ctx, dark, 5);
    ctx.save();
    ctx.clip();
    const gradient = ctx.createRadialGradient(-r * 0.25, -h * 0.77, 0, -r * 0.1, -h * 0.63, r * 1.27);
    gradient.addColorStop(0, "#fff0c359");
    gradient.addColorStop(0.45, "#fee18211");
    gradient.addColorStop(1, "#2b0e05a6");
    ctx.fillStyle = gradient;
    ctx.fill();
    for (let i = 0; i < 400; i++) {
      const u = random(i * 4) * 2 - 1;
      const y = -h * random(8 + i * 7);
      ctx.beginPath();
      ctx.moveTo(u * r, y);
      ctx.lineTo(u * r + u * 4, y + 3 + random(i) * 4);
      line(ctx, i % 3 ? "#240d0466" : "#ffeabd77", 1.45);
    }
    // Project the ivory remnants of the universal veil on the curved surface.
    for (let row = 0; row < 4; row++) {
      const phi = 0.31 + row * 0.345,
        count = 4 + row * 2;
      for (let i = 0; i < count; i++) {
        const a = ((i + 0.38 + 0.22 * random(row * 20 + i)) / count - 0.5) * Math.PI;
        const x = Math.sin(a) * Math.sin(phi);
        const y = -h * Math.cos(phi) - gillDepth * Math.cos(a) * Math.sin(phi);
        const size = (0.04 + random(20 * row + i) * 0.082) * r;
        oval(
          ctx,
          r * x,
          y,
          size * (0.4 + 0.6 * Math.cos(a)),
          size * (0.3 + 0.45 * Math.sin(phi)),
          paper,
          x * 0.72,
        );
        line(ctx, "#51200d", Math.max(1, size * 0.09));
      }
    }
    ctx.restore();
    ctx.restore();
  }

  // Motion under gravity with air resistance, then drift in the air beneath the cap.
  function spores(ctx, p, phase, cycle, front) {
    const count = p.r > 200 ? 204 : 102;
    for (let i = front ? 1 : 0; i < count; i += 2) {
      const key = i * 17 + p.r + (phase < 0.3 ? cycle - 1 : cycle) * 119;
      const release = 0.36 + 0.505 * random(key);
      const flight = 0.13 + 0.096 * random(key + 1);
      const time = phase < 0.3 ? phase + 1 : phase;
      const t = (time - release) / flight;
      if (t < 0 || t > 1) continue;
      const u = (random(key + 2) < 0.5 ? -1 : 1) * (0.235 + 0.694 * random(key + 3));
      const startX = p.x + u * p.r;
      const startY = p.y + Math.sqrt(1 - u * u) * p.d * 0.96 + u * p.r * p.tilt;
      const drop = (t - 0.11 * (1 - Math.exp(-t / 0.11))) / 0.89;
      const x = startX + Math.sin(t * 6 + key) * 13 * t + u * t * (60 + 45 * random(key + 4));
      const y = mix(startY, p.soil - 40 * random(key + 5), drop);
      const radius = 2.5 + random(key + 6) * 4.1;
      ctx.save();
      ctx.globalAlpha = ease(0, 0.09, t) * (1 - ease(0.8, 1, t)) * (0.68 + 0.32 * random(key + 7));
      oval(ctx, x, y, radius * 2.1, radius * 2.1, "#f8a73330");
      oval(ctx, x, y, radius * 0.76, radius, "#ffe8ae", Math.sin(key + 6 * t));
      ctx.restore();
    }
  }

  function grass(ctx) {
    for (const p of plants) {
      for (let i = 0; i < 44; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const x = p.root + dir * random(8 + i) * 79;
        const y = p.soil + 8 + random(i + 1) * 17;
        const dx = dir * (11 + random(14 + i) * 63),
          dy = 24 + random(i * 5) * 82;
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.quadraticCurveTo(x + dx * 0.25, y - dy * 0.84, x + dx, y - dy);
        ctx.quadraticCurveTo(x + dx * 0.32, y - dy * 0.61, x + 5, y);
        ctx.fillStyle = i % 3 === 0 ? ochre : dark;
        ctx.fill();
        line(ctx, i % 3 === 0 ? dark : "#e0a65e", 1.5);
      }
    }
  }

  window.createMushroomScene = (canvas, plate) => {
    const ctx = canvas.getContext("2d");
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const bed = document.createElement("canvas");
    bed.width = canvas.width;
    bed.height = canvas.height;
    const soil = bed.getContext("2d");
    soil.scale(bed.width / width, bed.height / height);
    grass(soil);
    let last = -1,
      lastColor;
    return (t, duration, color) => {
      const frame = Math.floor(t * 30);
      if (frame === last && color === lastColor) return;
      last = frame;
      lastColor = color;
      const clock = (3 * t) / duration + 0.92;
      const cycle = Math.floor(clock),
        phase = clock - cycle;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
      const shine = 0.5 + 0.45 * ease(0.125, 0.41, phase) * (1 - ease(0.91, 1, phase));
      engraving(ctx, plate, rays, shine);
      for (const [x, y, r] of stars) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.45 + x * 2);
        ctx.save();
        ctx.translate(x, y);
        const size = 0.68 + 0.35 * pulse;
        ctx.scale(size, size);
        ctx.globalAlpha = 0.65 + 0.35 * pulse;
        ctx.drawImage(
          plate,
          ((x - r) * plate.width) / width,
          ((y - r) * plate.height) / height,
          (r * 2 * plate.width) / width,
          (r * 2 * plate.height) / height,
          -r,
          -r,
          2 * r,
          2 * r,
        );
        ctx.restore();
      }
      for (const p of plants) {
        const age = phase - p.delay;
        const mature = ease(0.29, 0.34, age);
        const aging = 1 - ease(0.923, 0.999, phase);
        if (mature < 1) {
          sprout(ctx, p, age, color);
        }
        engraving(ctx, plate, p.mask, mature * aging);
        spores(ctx, p, phase, cycle, false);
      }
      engraving(ctx, plate, ground);
      ctx.drawImage(bed, 0, 0, width, height);
      // A few settled spores catch the light where the next generation emerges.
      const sprouting = phase > 0.5 ? phase - 1 : phase;
      if (Math.abs(sprouting) < 0.12) {
        for (const p of plants)
          for (let i = 0; i < 24; i++) {
            const x = p.root + (random(i + 62) - 0.5) * 220;
            const y = p.soil - random(i + 3) * 96;
            ctx.save();
            ctx.globalAlpha =
              (1 - ease(0.02, 0.12, Math.abs(sprouting))) * (0.55 + 0.35 * Math.cos(t * 3 + i));
            oval(ctx, x, y, 12, 11, "#f49a172e");
            oval(ctx, x, y, 4, 4, paper);
            ctx.restore();
          }
      }
      for (const p of plants) spores(ctx, p, phase, cycle, true);
    };
  };
})();
