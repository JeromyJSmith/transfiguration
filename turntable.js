// Scene coordinates are measured on the 941 by 1672 overhead camera plate.
(function () {
  "use strict";
  const tau = Math.PI * 2;
  const center = [389, 767];
  const pivot = [846, 485];
  const smooth = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t));
  const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
  const circle = (ctx, x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
  };
  function layer(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext("2d");
  }

  // The printed label and ivory inclusions rotate with the PVC. Reflections
  // live on the stationary lighting pass so they never orbit the spindle.
  function pressing(art) {
    const ink = layer(880, 880);
    ink.drawImage(art, 389, 15, 880, 900, 0, 0, 880, 880);
    const dots = ink.getImageData(0, 0, 880, 880);
    const pixels = dots.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const x = ((i / 4) % 880) + 0.5 - 440;
      const y = Math.floor(i / 3520) + 0.5 - 440;
      const distance = Math.hypot(x, y);
      if (distance < 169) continue;
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      const cream = smooth((g - 145) / 48) * smooth((g - b + 2) / 26);
      const red = clamp((r - g * 0.47) * 0.39 + 96, 142, 202);
      pixels[i] = red * (1 - cream) + r * cream;
      pixels[i + 1] = (6 + g * 0.05) * (1 - cream) + g * cream;
      pixels[i + 2] = (15 + b * 0.06) * (1 - cream) + b * cream;
      pixels[i + 3] = 255 * smooth((439.75 - distance) / 1.25);
    }
    ink.putImageData(dots, 0, 0);
    return ink.canvas;
  }

  function reflections() {
    const light = layer(900, 900);
    light.translate(450, 450);
    const gradient = light.createConicGradient(0, 0, 0);
    [
      [0, 0],
      [0.042, 0.03],
      [0.089, 0.12],
      [0.108, 0.34],
      [0.118, 0.2],
      [0.159, 0.025],
      [0.29, 0],
      [0.325, 0.08],
      [0.36, 0.015],
      [0.53, 0],
      [0.575, 0.03],
      [0.598, 0.19],
      [0.619, 0.41],
      [0.628, 0.31],
      [0.665, 0.04],
      [0.71, 0],
      [0.865, 0.09],
      [0.904, 0.01],
      [1, 0],
    ].forEach(([t, alpha]) => gradient.addColorStop(t, "rgba(255,222,178," + alpha + ")"));
    light.fillStyle = gradient;
    circle(light, 0, 0, 449);
    light.fill();
    light.globalCompositeOperation = "destination-out";
    circle(light, 0, 0, 174);
    light.fillStyle = "#000";
    light.fill();
    light.globalCompositeOperation = "source-over";
    for (let radius = 181; radius < 448; radius += 1.87) {
      light.lineWidth = 0.66;
      light.strokeStyle = "rgba(56,6,1," + (0.07 + 0.075 * Math.pow(Math.sin(radius * 25), 2)) + ")";
      circle(light, 0, 0, radius);
      light.stroke();
    }
    return light.canvas;
  }

  // Articulated pickup. Mask the visible metal from the original deck, with
  // a separate moving shadow and a fixed bearing at the pivot.
  const pickup = new Path2D(
    [
      "M818 512 L850 521 L836 580 L832 579",
      "C819 622 828 676 823 752 C822 834 781 877 736 924",
      "L717 949 L712 946 Q722 957 705 971 L678 1003 L694 1030 L690 1035",
      "L673 1009 L646 1038 L638 1039 L627 1051 L611 1035 L620 1024 L608 1012",
      "Q607 1007 615 1002 L684 933 Q689 928 696 934 L720 906 L723 907",
      "C766 860 798 828 800 753 C804 674 795 621 810 575 L806 574 Z",
    ].join(" "),
  );

  function equipment(plate) {
    const base = layer(941, 1672);
    base.drawImage(plate, 0, 0);
    const arm = layer(300, 580);
    arm.translate(-580, -490);
    arm.clip(pickup);
    arm.drawImage(plate, 0, 0);
    const shadow = layer(320, 600);
    shadow.shadowColor = "rgba(0,0,0,.72)";
    shadow.shadowBlur = 10;
    shadow.shadowOffsetX = 6;
    shadow.shadowOffsetY = 10;
    shadow.drawImage(arm.canvas, 6, 6);
    base.save();
    base.clip(
      new Path2D("M801 552 L855 568 L833 686 L836 786 L806 875 L690 1030 L590 1070 L600 975 L765 825 Z"),
    );
    base.fillStyle = "#170f09";
    base.fillRect(590, 550, 262, 542);
    base.drawImage(plate, 837, 679, 31, 344, 788, 632, 53, 407);
    base.restore();
    // Reconstruct the continuous platter rim where the parked arm crossed it.
    base.save();
    base.translate(...center);
    base.scale(1, 1.022);
    base.beginPath();
    base.arc(0, 0, 404, 0.105, 0.84);
    base.arc(0, 0, 370, 0.84, 0.105, true);
    base.closePath();
    base.clip();
    base.rotate(1.32);
    base.scale(1, 1 / 1.022);
    base.drawImage(plate, -center[0], -center[1]);
    base.restore();
    // Lift the two static meter needles and the sliding pitch cap out of the plate.
    [0, 178].forEach((dx) => {
      for (let y = 1446; y < 1497; y++) {
        const x = Math.round(336 + dx + 0.632 * (y - 1462));
        base.drawImage(plate, x + 4, y, 5, 1, x - 2, y, 5, 1);
      }
    });
    base.drawImage(plate, 865, 909, 56, 41, 865, 966, 56, 41);
    return { base: base.canvas, arm: shadow.canvas };
  }

  function meter(ctx, x, value) {
    ctx.save();
    ctx.translate(x, 1508);
    ctx.rotate(-0.71 + clamp(value, 0, 1.05) * 1.44);
    ctx.shadowBlur = 1.8;
    ctx.shadowColor = "rgba(120,50,2,.75)";
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -71);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#301405";
    ctx.stroke();
    ctx.restore();
  }

  function dial(ctx, photo, x, y, r, angle) {
    ctx.save();
    ctx.translate(x, y);
    circle(ctx, 0, 0, r);
    ctx.clip();
    ctx.rotate(angle);
    ctx.drawImage(photo, -x, -y);
    ctx.beginPath();
    ctx.moveTo(0, -r + 2);
    ctx.lineTo(0, -r + 11);
    ctx.strokeStyle = "#2c1307";
    ctx.lineWidth = 2.7;
    ctx.stroke();
    ctx.restore();
  }

  function makeEngine(canvas, plate, art, movieStart, movieEnd) {
    const ctx = canvas.getContext("2d");
    const vinyl = pressing(art);
    const glaze = reflections();
    const { base, arm } = equipment(plate);
    function draw(t, state) {
      const { left: levelL, right: levelR, angle: rotation } = state;
      const progress = clamp(t / 171.6, 0, 1);
      ctx.setTransform(canvas.width / 941, 0, 0, canvas.height / 1672, 0, 0);
      ctx.drawImage(base, 0, 0);

      ctx.save();
      ctx.translate(...center);
      ctx.scale(1, 1.022);
      ctx.save();
      ctx.rotate(rotation);
      ctx.drawImage(vinyl, -375, -375, 750, 750);
      ctx.restore();
      ctx.save();
      ctx.rotate(0.036 * Math.sin(t * 0.26));
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(glaze, -375, -375, 750, 750);
      ctx.restore();
      const shade = ctx.createLinearGradient(-185, -340, 210, 340);
      shade.addColorStop(0, "rgba(255,165,68,.085)");
      shade.addColorStop(0.42, "rgba(87,19,2,.055)");
      shade.addColorStop(1, "rgba(32,0,1,.36)");
      ctx.fillStyle = shade;
      circle(ctx, 0, 0, 374.5);
      ctx.fill();
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = "rgba(255,189,145,.6)";
      ctx.stroke();
      ctx.restore();

      // A punched-out viewport shows the synchronized video beneath this layer.
      // The film stays upright while the narrow outer ring continues to spin.
      // Dissolve as the melting cap reveals the center of the disc, frames 508–558.
      const movie = state.movieVisible
        ? smooth((t - movieStart) / 1.12) * smooth((movieEnd - t) / (50 / 60))
        : 0;
      if (movie > 0) {
        ctx.save();
        ctx.globalAlpha = movie;
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.ellipse(389, 767, 344, 351.57, 0, 0, tau);
        ctx.fillStyle = "black";
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 1 - movie;
      circle(ctx, 389, 767, 11.9);
      ctx.clip();
      ctx.drawImage(plate, 374, 747, 29, 30, 376, 754, 26, 27);
      ctx.restore();
      ctx.save();
      ctx.translate(...pivot);
      ctx.rotate(0.055 + progress * 0.234);
      ctx.drawImage(arm, 574 - pivot[0], 484 - pivot[1]);
      ctx.restore();
      meter(ctx, 365, levelL);
      meter(ctx, 543, levelR);
      const s = state;
      dial(ctx, plate, 171, 1478, 44, (s.volume - 0.5) * 4.45);
      dial(ctx, plate, 719, 1495, 29, s.bass * 0.19);
      dial(ctx, plate, 820, 1495, 29, s.treble * 0.19);
      dial(ctx, plate, 68, 433, 37, s.balance * 2.34);
      ctx.drawImage(plate, 867, 971, 53, 31, 867, 958 - (s.rate - 1) * 422, 53, 31);
      if (s.mono) {
        ctx.fillStyle = "#ffb844";
        circle(ctx, 190, 1578, 6);
        ctx.fill();
      }
      if (s.muted) {
        ctx.fillStyle = "rgba(38,11,1,.85)";
        circle(ctx, 50, 1061, 12);
        ctx.fill();
      }
    }
    return draw;
  }
  window.turntableEngine = makeEngine;
})();
