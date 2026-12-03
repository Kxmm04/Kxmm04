const canvas = document.querySelector('#planet');
const ctx = canvas.getContext('2d');
const score = document.querySelector('#score');
const paletteButton = document.querySelector('#palette');

const palettes = [
  { name: 'Olive', light: '#eef0b9', mid: '#859253', dark: '#303921', ring: '#dae2a2' },
  { name: 'Ember', light: '#ffd5a2', mid: '#b87150', dark: '#422c29', ring: '#ffc694' },
  { name: 'Violet', light: '#ddd2ff', mid: '#8a80bc', dark: '#332947', ring: '#d2b9ff' },
];
const camera = { yaw: 0, pitch: -.18, zoom: 1 };
let paletteIndex = 0;
let drag = null;
let width;
let height;

function spherePoint(longitude, latitude, radius = 1) {
  return [
    radius * Math.sin(longitude) * Math.cos(latitude),
    radius * Math.sin(latitude),
    radius * Math.cos(longitude) * Math.cos(latitude),
  ];
}

const surface = Array.from({ length: 1400 }, (_, i) =>
  spherePoint(i * 2.39996, Math.asin(1 - 2 * (i + .5) / 1400)));
const orbit = Array.from({ length: 240 }, (_, i) => {
  const angle = i * Math.PI / 120;
  return [1.53 * Math.cos(angle), .43 * Math.sin(angle), 1.42 * Math.sin(angle)];
});

const stars = [[.1, .37], [1.4, -.24], [2.65, .32], [3.75, -.4], [5.1, .17]]
  .map(([longitude, latitude], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'star';
    button.setAttribute('aria-label', 'Collect star ' + (i + 1));
    button.textContent = '✦';
    document.querySelector('#stars').append(button);
    return { position: spherePoint(longitude, latitude, 1.02), button, collected: false };
  });

function updateScore() {
  const count = stars.filter(star => star.collected).length;
  score.value = count === stars.length ? '5 / 5 · All stars found!' : count + ' / 5 stars';
}

function draw() {
  const palette = palettes[paletteIndex];
  const unit = Math.min(width * .29, height * .32) * camera.zoom;
  const centerX = width / 2;
  const centerY = height / 2;
  const cy = Math.cos(camera.yaw);
  const sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch);
  const sp = Math.sin(camera.pitch);

  function project([x, y, z]) {
    const rx = x * cy + z * sy;
    const rz = z * cy - x * sy;
    return [centerX + rx * unit, centerY - (y * cp - rz * sp) * unit, y * sp + rz * cp];
  }

  function drawOrbit(front) {
    ctx.fillStyle = palette.ring;
    ctx.globalAlpha = front ? .73 : .25;
    for (const point of orbit) {
      const [x, y, z] = project(point);
      if ((z >= 0) === front) ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#b4bf86';
  for (let i = 1; i <= 100; i++) {
    ctx.globalAlpha = .14 + (i % 5) * .10;
    ctx.fillRect((i * .618034 % 1) * width, (i * .414214 % 1) * height, i % 7 === 0 ? 2 : 1, 1);
  }
  ctx.globalAlpha = 1;
  drawOrbit(false);

  const gradient = ctx.createRadialGradient(centerX - unit * .42, centerY - unit * .46, 0,
    centerX, centerY, unit * 1.14);
  gradient.addColorStop(0, palette.light);
  gradient.addColorStop(.53, palette.mid);
  gradient.addColorStop(1, palette.dark);
  ctx.beginPath();
  ctx.arc(centerX, centerY, unit, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.fillStyle = palette.dark;
  for (const point of surface) {
    const [x, y, z] = project(point);
    if (z < 0) continue;
    ctx.globalAlpha = .25 + z * .35;
    const size = 1 + z * 1.15;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  drawOrbit(true);

  for (const star of stars) {
    const [x, y, z] = project(star.position);
    star.button.hidden = star.collected || z < .16 || x < 18 || x > width - 18 || y < 18 || y > height - 18;
    star.button.style.left = x + 'px';
    star.button.style.top = y + 'px';
  }
}

function zoomBy(amount) {
  camera.zoom = Math.max(.65, Math.min(1.38, camera.zoom + amount));
  draw();
}

for (const star of stars) {
  star.button.addEventListener('click', () => {
    star.collected = true;
    updateScore();
    draw();
    canvas.focus({ preventScroll: true });
  });
}

canvas.addEventListener('pointerdown', event => {
  if (drag || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (event.pointerId !== drag?.id) return;
  camera.yaw += (event.clientX - drag.x) * .012;
  camera.pitch = Math.max(-1.3, Math.min(1.3, camera.pitch + (event.clientY - drag.y) * .012));
  drag.x = event.clientX;
  drag.y = event.clientY;
  draw();
});
canvas.addEventListener('lostpointercapture', event => {
  if (event.pointerId === drag?.id) drag = null;
});
canvas.addEventListener('wheel', event => {
  if (document.activeElement !== canvas) return;
  event.preventDefault();
  zoomBy(event.deltaY < 0 ? .07 : -.07);
}, { passive: false });

canvas.addEventListener('keydown', event => {
  const keys = {
    ArrowLeft: () => { camera.yaw -= .16; },
    ArrowRight: () => { camera.yaw += .16; },
    ArrowUp: () => { camera.pitch = Math.max(-1.3, camera.pitch - .16); },
    ArrowDown: () => { camera.pitch = Math.min(1.3, camera.pitch + .16); },
    '+': () => { camera.zoom = Math.min(1.38, camera.zoom + .1); },
    '-': () => { camera.zoom = Math.max(.65, camera.zoom - .1); },
  };
  if (!Object.hasOwn(keys, event.key)) return;
  event.preventDefault();
  keys[event.key]();
  draw();
});
document.querySelector('#zoom-in').addEventListener('click', () => zoomBy(.1));
document.querySelector('#zoom-out').addEventListener('click', () => zoomBy(-.1));
paletteButton.addEventListener('click', () => {
  paletteIndex = (paletteIndex + 1) % palettes.length;
  paletteButton.textContent = 'Palette · ' + palettes[paletteIndex].name;
  draw();
});
document.querySelector('#reset').addEventListener('click', () => {
  Object.assign(camera, { yaw: 0, pitch: -.18, zoom: 1 });
  for (const star of stars) star.collected = false;
  updateScore();
  draw();
});

new ResizeObserver(([entry]) => {
  width = entry.contentRect.width;
  height = entry.contentRect.height;
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw();
}).observe(canvas);
