const canvas = document.querySelector('#dawn');
const ctx = canvas.getContext('2d', { alpha: false });
const beach = document.querySelector('#beach');
const sound = document.querySelector('#sound');
const replay = document.querySelector('#replay');

function clear() {
  ctx.fillStyle = '#060610';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawAscii(clip, frame, overlay = false) {
  if (!overlay) clear();
  const glyphs = clip.glyphs;
  const lineHeight = Math.min(15.5, (canvas.height - 12) / clip.rows);
  const colWidth = lineHeight / 2;
  const xMargin = (canvas.width - colWidth * clip.cols) / 2;
  const yMargin = (canvas.height - lineHeight * clip.rows) / 2;
  ctx.font = `${colWidth / .602}px Consolas, "Courier New", monospace`;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < frame.length; i++) {
    if (frame[i] === ' ') continue;
    const packed = frame.charCodeAt(i) - 33;
    ctx.fillStyle = clip.colors[Math.floor(packed / glyphs.length)];
    const glyph = glyphs[packed % glyphs.length];
    ctx.fillText(glyph, xMargin + colWidth * (i % clip.cols), yMargin + lineHeight * (Math.floor(i / clip.cols) + .5));
  }
}

const dawn = {
  cols: 100, rows: 48, glyphs: ' .,:;-=~+*#%@_/\\v',
  colors: ['#2d324c', '#554567', '#8b5269', '#d77569', '#fda171', '#ffce89',
    '#ffe9b5', '#263452', '#263e5a', '#425b79', '#a2878d', '#ba6460', '#141b30',
    '#35445c'],
};
const sunriseDuration = 11000;
const heartStart = sunriseDuration + 1000;
const heartDuration = 1800;
const sunContours = Array.from({ length: 84 }, (_, i) => {
  const a = 2 * Math.PI * i / 84;
  const sine = Math.sin(a);
  const cosine = Math.cos(a);
  const heartHeight = 13 * cosine - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a);
  return [13 * sine, -7.15 * cosine, 14.3 * sine ** 3, (-2.5 - heartHeight) * .51];
});

function heartSunRows(elapsed, sunY) {
  const progress = Math.min(1, Math.max(0, (elapsed - heartStart) / heartDuration));
  if (progress === 0) return null;
  const t = progress * progress * (3 - 2 * progress);
  const outline = sunContours.map(([cx, cy, hx, hy]) => [cx + t * (hx - cx), cy + t * (hy - cy)]);
  return Array.from({ length: dawn.rows }, (_, y) => [.88, 1, 1.17].map(scale => {
    const level = (y - sunY) / scale;
    const crossings = [];
    for (let i = 0; i < outline.length; i++) {
      const [ax, ay] = outline[i];
      const [bx, by] = outline[(i + 1) % outline.length];
      if ((ay > level) !== (by > level)) {
        crossings.push(scale * (ax + (bx - ax) * (level - ay) / (by - ay)));
      }
    }
    return crossings.sort((a, b) => a - b);
  }));
}

function withinSunSpan(x, crossings) {
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    if (x >= crossings[i] && x <= crossings[i + 1]) return true;
  }
  return false;
}

const coupleClip = {
  cols: 200, rows: 96, glyphs: ' .,:;-=+*#%@',
  colors: ['#344153', '#596b81', '#8da1b5', '#c3c0bd',
    '#47394d', '#785f77', '#aa859c', '#dfb8ad',
    '#362b31', '#634443', '#9a7063', '#d6ab91',
    '#493433', '#79554b', '#ab7b64', '#dfab88',
    '#263341', '#46566a', '#748497', '#aaa1a8'],
};

function smoothContour(points) {
  return points.flatMap(([bx, by], i) => {
    const [ax, ay] = points[(i + points.length - 1) % points.length];
    const [cx, cy] = points[(i + 1) % points.length];
    const [dx, dy] = points[(i + 2) % points.length];
    return [0, .25, .5, .75].map(t => {
      const interpolate = (a, b, c, d) => b + .5 * t * (c - a
        + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a)));
      return [interpolate(ax, bx, cx, dx), interpolate(ay, by, cy, dy)];
    });
  });
}

function buildCouple() {
  // Far legs and hips first, then backs, napes, and hair closest to the viewer.
  const garments = [
    [16, [[1,29],[3,24],[8,20],[15,22],[20,26],[34,27],[42,29],[42,32],[27,34],[7,34]]],
    [16, [[42,29],[55,27],[64,25],[70,21],[77,20],[82,23],[82,28],[79,32],[66,34],[45,33]]],
    [0, [[10,15],[19,12],[24,11],[32,11],[38,13],[43,16],[45,22],[43,27],[40,30],[28,32],[13,31],[8,28],[6,24],[7,19]]],
    [4, [[47,16],[52,14],[61,14],[66,16],[70,20],[72,25],[76,29],[72,31],[66,29],[63,27],[61,31],[48,32],[43,29],[45,23],[44,20]]],
    [12, [[9,24],[11,26],[9,29],[6,31],[3,31],[4,29],[7,26]]],
    [12, [[73,26],[76,27],[79,29],[78,31],[74,31],[71,29]]],
    [12, [[23,8],[30,7],[33,9],[32,11],[34,13],[31,14],[25,14],[21,12],[23,11]]],
    [12, [[52,10],[60,10],[62,13],[63,15],[60,16],[54,16],[50,15],[52,13]]],
    [8, [[19,5],[21,2],[26,1],[31,1],[35,3],[36,6],[34,9],[33,10],[29,11],[26,10],[23,11],[20,9]]],
    [8, [[48,8],[49,5],[53,3],[59,3],[64,5],[66,8],[66,13],[65,17],[68,22],[65,24],[61,23],[59,24],[55,21],[51,20],[50,17],[48,14]]],
  ];
  const cells = new Map();
  for (const [material, vertices] of garments) {
    const outline = smoothContour(vertices);
    const top = Math.min(...outline.map(([, y]) => y));
    for (let y = Math.floor(top); y <= 34; y++) {
      const middle = y + .5;
      const crossings = outline.flatMap(([ax, ay], i) => {
        const [bx, by] = outline[(i + 1) % outline.length];
        return (ay > middle) !== (by > middle) ? [ax + (bx - ax) * (middle - ay) / (by - ay)] : [];
      }).sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const [left, right] = crossings.slice(i, i + 2);
        for (let x = Math.ceil(left - .5); x < right - .5; x++) {
          const across = (x + .5 - left) / (right - left);
          const edge = Math.min(x + .5 - left, right - x - .5);
          const rim = middle - top < 1.3 || (edge < .8 && (x < 42 ? across > .5 : across < .5));
          const fold = Math.sin(x * .47 + .15 * y + 1.25 * Math.sin(y * .61));
          const weave = dawnNoise(x + material * 11, y + 94);
          const rounded = Math.sin(across * Math.PI);
          const light = .30 + .18 * rounded - .010 * (y - top) + .092 * fold + .085 * weave;
          const col = 58 + x;
          const row = 61 + y;
          cells.set(row * coupleClip.cols + col, { col, row, material, light, rim, weave });
        }
      }
    }
  }
  return [...cells.entries()];
}

const couplePixels = buildCouple();
const coupleMask = new Set(couplePixels.map(([, { col, row }]) =>
  Math.floor(row / 2) * dawn.cols + Math.floor(col / 2)));

function coupleFrame(elapsed) {
  const sunrise = Math.min(1, elapsed / sunriseDuration);
  const { cols, rows, glyphs } = coupleClip;
  const pixels = Array(cols * rows).fill(' ');
  for (const [index, { material, light, rim, weave }] of couplePixels) {
    const exposure = light + .16 * sunrise + (rim ? .24 + .15 * sunrise : 0);
    const shade = Math.max(0, Math.min(3, Math.floor(exposure * 4)));
    const glyph = Math.max(2, Math.min(glyphs.length - 1, Math.round(4.5 + 5.6 * exposure + 2 * weave)));
    pixels[index] = String.fromCharCode(33 + (material + shade) * glyphs.length + glyph);
  }
  return pixels.join('');
}

function dawnNoise(x, y) {
  let value = Math.imul(x + 173, 0x45d9f3b) ^ Math.imul(y + 79, 0x27d4eb2d);
  value = Math.imul(value ^ (value >>> 15), 0x85ebca6b);
  return ((value ^ (value >>> 13)) >>> 0) / 4294967296;
}

function sunriseFrame(elapsed) {
  const seconds = elapsed / 1000;
  const progress = Math.min(1, elapsed / sunriseDuration);
  const eased = progress * progress * (3 - 2 * progress);
  const horizon = 27;
  const center = 49.5 + 2.6 * Math.sin(seconds * .55) + .7 * Math.sin(seconds * .23);
  const rise = .58 * progress + .42 * eased;
  const bob = .62 * eased * Math.sin(seconds * .79);
  const sunY = horizon + 9.4 - 18.4 * rise + bob;
  const heartRows = heartSunRows(elapsed, sunY);
  const { cols, rows, glyphs } = dawn;
  const cells = Array(cols * rows).fill(' ');
  function place(x, y, glyph, color) {
    if (x >= 0 && x < cols && y >= 0 && y < rows) {
      cells[y * cols + x] = String.fromCharCode(33 + color * glyphs.length + glyphs.indexOf(glyph));
    }
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = x - center;
      const edge = Math.min(1, (x + 1) / 8, (cols - x) / 8);
      const grain = dawnNoise(x, y);
      if (y < horizon) {
        const depth = y / horizon;
        const glow = Math.exp(-((dx / 39) ** 2)) * depth ** 1.65;
        const cloudX = x - seconds * (1.18 + .073 * y);
        const bank = Math.sin(cloudX * .089 + y * .81)
          + .69 * Math.sin(cloudX * .176 - y * 1.39)
          + .27 * Math.sin((x - seconds * .71) * .048 + y * .47);
        const cloudGrain = dawnNoise(Math.floor(cloudX), y);
        const cloud = y > 5 && bank > .93 && cloudGrain > .27;
        const star = grain > .981 && y < 16 && dawnNoise(x, y + 50) > .54 * progress;
        const twinkle = Math.sin(seconds * (1.1 + grain) + x * .73 + y * 1.32);
        const skyColor = depth * 1.8 + glow * (1.55 + eased);
        if (star && twinkle > -.67) {
          place(x, y, twinkle > .9 && grain > .99 ? '+' : '.', twinkle > .35 ? 10 : 1);
        } else if (cloud || grain < edge * (.12 + .40 * glow)) {
          place(x, y, cloud ? (bank > 1.30 ? '-' : ':') : (glow > .52 ? ':' : '.'),
            Math.min(4, Math.floor(skyColor + (cloud ? .48 : 0))));
        }

        const r = (dx / 13) ** 2 + ((y - sunY) / 7.15) ** 2;
        const core = heartRows ? withinSunSpan(dx, heartRows[y][0]) : r <= .79;
        const disk = heartRows ? withinSunSpan(dx, heartRows[y][1]) : r <= 1;
        const halo = heartRows ? withinSunSpan(dx, heartRows[y][2]) : r < 1.53;
        if (disk) {
          place(x, y, core ? (grain > .50 ? '#' : '@') : '*',
            !core && (heartRows || r > .87) ? 4 : y < sunY + 2 ? 6 : 5);
        } else if (halo && grain < .14 + .16 * eased) {
          place(x, y, '.', 4);
        }

        const side = Math.abs(dx);
        const ridge = horizon - Math.max(0, side - 23) * .22
          - (1.3 * Math.sin(x * .31) + .6 * Math.sin(x * .71)) * Math.max(0, (side - 23) / 27);
        if (side > 24 && y >= ridge && grain < edge * .94) {
          place(x, y, y < ridge + 1 ? '_' : ':', y < ridge + 1 ? 9 : 12);
        }
      } else {
        const shore = y - horizon;
        const rolling = Math.sin(x * .24 + shore * 1.29 - seconds * 1.52)
          + .61 * Math.cos(x * .11 - shore * 1.87 + seconds * .54);
        const reflection = (dx - 3.8 * Math.sin(y * .81 + seconds)) / (6 + .57 * shore);
        const reflectedLight = Math.exp(-(reflection ** 2)) * (.31 + .69 * eased);
        const fade = Math.max(.28, 1 - (shore / 23) ** 2);
        if (shore === 0 && grain > .12) {
          place(x, y, reflectedLight > .25 ? '=' : '_', reflectedLight > .24 ? 4 : 9);
        } else if (grain < edge * fade * (.38 + .35 * reflectedLight + .17 * Math.max(0, rolling))) {
          const crest = rolling > .57;
          const gold = reflectedLight > (.30 + .18 * grain) && rolling > -.52;
          place(x, y, gold ? (crest ? '=' : '-') : (crest ? '~' : '.'),
            gold ? (reflectedLight > .67 && crest ? 5 : 11) : (crest ? 9 : 7));
        }
      }
    }
  }

  if (seconds > 1) {
    const glide = Math.floor((seconds - 1) * 2.3) % 110;
    for (const [offset, height] of [[0, 12], [6, 9], [11, 13]]) {
      const x = 19 + glide + offset;
      const y = height + Math.round(Math.sin(seconds * 1.5 + offset));
      place(x - 1, y - 1, '\\', 10);
      place(x, y, 'v', 10);
      place(x + 1, y - 1, '/', 10);
    }
  }

  // The uneven edge of the near shore.
  for (let x = 0; x < cols; x++) {
    const shore = rows - 3 - Math.round(1.1 * Math.sin(x * .17) + .9 * Math.sin(x * .39));
    for (let y = shore; y < rows; y++) {
      cells[y * cols + x] = ' ';
      if (dawnNoise(x, y) < (y === shore ? .76 : .34)) {
        place(x, y, y === shore ? '_' : ':', y === shore ? 13 : 0);
      }
    }
  }
  for (const cell of coupleMask) cells[cell] = ' ';
  return cells.join('');
}

let animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let started = null;
let lastFrame = -1;
let mutedByChoice = false;
beach.volume = .48;

function updateSound() {
  const waiting = started === null;
  sound.textContent = waiting ? 'Start sunrise with sound' : (beach.paused ? 'Play beach sounds' : 'Mute beach sounds');
  sound.classList.toggle('is-ready', waiting);
  replay.hidden = waiting;
}

function startSunrise() {
  if (started === null) started = performance.now();
  updateSound();
}

function playBeach() {
  if (mutedByChoice || !beach.paused) return;
  beach.play().then(startSunrise, error => {
    // Hold the opening frame until the visitor can start the sound and animation together.
    if (error?.name === 'NotAllowedError') updateSound();
    else startSunrise();
  });
}

sound.addEventListener('click', () => {
  if (beach.paused) {
    mutedByChoice = false;
    playBeach();
  } else {
    mutedByChoice = true;
    beach.pause();
    updateSound();
  }
});

document.addEventListener('click', event => {
  if (event.target !== sound) playBeach();
});

replay.addEventListener('click', () => {
  animate = true;
  started = performance.now();
  lastFrame = -1;
});

function tick(now) {
  const elapsed = started === null ? 0 : Math.max(0, now - started);
  const current = animate ? Math.floor(elapsed / 66) * 66 : heartStart + heartDuration;
  if (current !== lastFrame) {
    drawAscii(dawn, sunriseFrame(current));
    drawAscii(coupleClip, coupleFrame(current), true);
    lastFrame = current;
  }
  requestAnimationFrame(tick);
}

updateSound();
playBeach();
requestAnimationFrame(tick);
