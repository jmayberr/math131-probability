const simulator = document.querySelector('#farkle-interactive');
const form = simulator.querySelector('form');
const rollInput = simulator.querySelector('input');
const result = simulator.querySelector('.farkle-result');
const canvas = simulator.querySelector('canvas');
const context = canvas.getContext('2d');
const expected = 2 / 3;
const countFormat = new Intl.NumberFormat('en-US');
const percentFormat = new Intl.NumberFormat('en-US', {
  style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1
});
let simulation;

function simulate(rolls) {
  let farkles = 0;
  const samples = [];
  const stride = Math.ceil(rolls / 1000);
  for (let n = 1; n <= rolls; n++) {
    const die = 1 + Math.floor(Math.random() * 6);
    if (die !== 1 && die !== 5) farkles++;
    if (n === 1 || n === rolls || n % stride === 0) samples.push([n, farkles / n]);
  }
  return { rolls, farkles, samples };
}

function drawChart() {
  if (!context || !simulation) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);

  const left = 52;
  const top = 16;
  const right = width - 27;
  const bottom = height - 46;
  const { rolls, samples } = simulation;
  const x = n => left + n / rolls * (right - left);
  const y = fraction => bottom - fraction * (bottom - top);

  context.font = '12px system-ui, sans-serif';
  context.textBaseline = 'middle';
  context.textAlign = 'right';
  context.fillStyle = '#425769';
  context.strokeStyle = '#d7e1e9';
  for (const tick of [0, .25, .5, .75, 1]) {
    context.fillText(`${tick * 100}%`, left - 8, y(tick));
    context.beginPath();
    context.moveTo(left, y(tick));
    context.lineTo(right, y(tick));
    context.stroke();
  }

  context.textAlign = 'center';
  const ticks = width > 350 ? [0, Math.floor(rolls / 2), rolls] : [0, rolls];
  for (const tick of new Set(ticks)) context.fillText(countFormat.format(tick), x(tick), bottom + 13);
  context.fillText('Number of rolls', (left + right) / 2, height - 10);

  context.strokeStyle = '#9b4a13';
  context.lineWidth = 2;
  context.setLineDash([6, 4]);
  context.beginPath();
  context.moveTo(left, y(expected));
  context.lineTo(right, y(expected));
  context.stroke();

  context.strokeStyle = '#214a6d';
  context.fillStyle = '#214a6d';
  context.setLineDash([]);
  context.beginPath();
  for (const [n, proportion] of samples) context.lineTo(x(n), y(proportion));
  context.stroke();
  const [lastRoll, lastProportion] = samples.at(-1);
  context.beginPath();
  context.arc(x(lastRoll), y(lastProportion), 3.5, 0, 2 * Math.PI);
  context.fill();
}

function run() {
  simulation = simulate(rollInput.valueAsNumber);
  const { rolls, farkles } = simulation;
  const rollCount = rolls === 1 ? '1 roll' : `${countFormat.format(rolls)} rolls`;
  result.textContent = `${countFormat.format(farkles)} Farkles in ${rollCount} (${percentFormat.format(farkles / rolls)}).`;
  drawChart();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (form.reportValidity()) run();
});
new ResizeObserver(drawChart).observe(canvas);
if (form.checkValidity()) run();
