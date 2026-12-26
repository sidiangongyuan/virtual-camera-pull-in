(() => {
  'use strict';
  const figure = document.getElementById('probe');
  // Figure 2, Unvanquished, chunk ending at latent index 66 (exclusive).
  const bins = ['0–6', '6–15', '15–30', '30–60'];
  const native = [1.38, 4.60, 11.22, 19.18];
  const pull = [1.42, 4.53, 9.23, 0.89];
  const last = bins.length - 1;
  const x = i => (i + 0.5) * 100 / bins.length + '%';
  const y = value => (1 - value / 22) * 100 + '%';

  function curve(values, round) {
    const segments = values.slice(1).map((v, i) =>
      `<line x1="${x(i)}" y1="${y(values[i])}" x2="${x(i+1)}" y2="${y(v)}"/>`);
    // The first two pairs nearly coincide. Both marks share the true x position.
    const marks = values.map((v, i) => round
      ? `<circle cx="${x(i)}" cy="${y(v)}" r="${i < 2 ? 7 : 5}"/>`
      : `<rect x="${x(i)}" y="${y(v)}" width="8" height="8" transform="translate(-4 -4)"/>`);
    return `<g class="${round ? 'p-native' : 'p-pull'}">${segments.join('')}${marks.join('')}</g>`;
  }

  figure.innerHTML = `
    <div class="p-head">
      <b>SD of the translation term</b>
      <button type="button" aria-label="Replay the distance chart">
        ${icon('refresh')}Replay
      </button>
    </div>
    <div class="p-key" aria-hidden="true">
      <span class="p-native">Native <b></b></span>
      <span class="p-pull">Pull-in <b></b></span>
      <strong></strong>
    </div>
    <div class="p-plot" role="slider" tabindex="0" aria-label="True distance to history frame"
         style="--bins:${bins.length}" aria-valuemin="0" aria-valuemax="${last}">
      <div class="p-field" aria-hidden="true">
        ${[0, 5, 10, 15, 20].map(v =>
          `<span class="p-grid" style="top:${y(v)}"><span>${v}</span></span>`).join('')}
        <div class="p-column"></div>
        <svg width="100%" height="100%">${curve(native, true)}${curve(pull, false)}</svg>
      </div>
      <div class="p-bins" aria-hidden="true">
        ${bins.map(bin => `<span>${bin}</span>`).join('')}
      </div>
    </div>
    <div class="p-axis">True distance to history frame (m)</div>
    <figcaption>LOCI-4step · Unvanquished · 10.0 s after the prefix
      <span>Memory only · <var>D</var> = 2 m</span>
    </figcaption>`;

  const plot = figure.querySelector('.p-plot');
  const svg = plot.querySelector('svg');
  const labels = plot.querySelectorAll('.p-bins span');
  const [a, b, bin] = figure.querySelectorAll('.p-key b, .p-key strong');
  let selected, animation;
  function select(i) {
    if (selected === i) return;
    selected = i;
    const distance = bins[i] + ' m';
    a.textContent = native[i].toFixed(2);
    b.textContent = pull[i].toFixed(2);
    bin.textContent = distance;
    plot.style.setProperty('--bin', i);
    labels.forEach((label, index) => label.classList.toggle('selected', i === index));
    plot.setAttribute('aria-valuenow', i);
    plot.setAttribute('aria-valuetext', distance + ', translation-logit standard deviation, ' +
      'native ' + a.textContent + ', memory-only pull-in ' + b.textContent);
  }

  function settle(i) {
    cancelAnimationFrame(animation);
    svg.style.clipPath = '';
    select(Math.max(0, Math.min(i, last)));
  }
  function replay() {
    settle(0);
    const start = performance.now();
    function draw(now) {
      const progress = Math.max(0, (now - start) / 1750);
      if (progress >= 1) return settle(last);
      const right = (1 - 0.5 / bins.length) * (1 - progress);
      svg.style.clipPath = `inset(-12px ${100 * right}% -12px 0)`;
      select(Math.floor((1 - right) * bins.length));
      animation = requestAnimationFrame(draw);
    }
    draw(start);
  }
  select(last);
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.42)) {
      observer.disconnect();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) replay();
    }
  }, {threshold: 0.42});
  observer.observe(figure);
  figure.querySelector('button').onclick = replay;

  function inspect(event) {
    observer.disconnect();
    const rect = plot.getBoundingClientRect();
    settle(Math.floor(bins.length * (event.clientX - rect.left) / rect.width));
  }
  plot.onpointerdown = event => {
    plot.setPointerCapture(event.pointerId);
    inspect(event);
  };
  plot.onpointermove = inspect;
  plot.onkeydown = event => {
    const keys = {ArrowRight: selected + 1, ArrowUp: selected + 1, End: last,
                  ArrowLeft: selected - 1, ArrowDown: selected - 1, Home: 0};
    if (keys[event.key] === undefined) return;
    observer.disconnect();
    event.preventDefault();
    settle(keys[event.key]);
  };
})();
