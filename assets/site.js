'use strict';
const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const icon = name => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  window.symbols[name] + '</svg>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 680px)');
const scaleBar = input => input.style.setProperty('--fill',
  (input.value - input.min) * 100 / (input.max - input.min) + '%');
const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const playIcon = (button, playing, name) => {
  button.innerHTML = icon(playing ? 'player-pause' : 'player-play');
  button.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + name);
  button.title = button.getAttribute('aria-label');
};
const pad = n => String(n).padStart(2, '0');
function clock(seconds) {
  const ts = Math.floor(10 * seconds + 1e-6);
  return pad(Math.floor(ts / 600)) + ':' + pad(Math.floor(ts / 10) % 60) + '.' + ts % 10;
}

all('i[data-icon]').forEach(node => node.outerHTML = icon(node.dataset.icon));
$('#summary').textContent = paper.abstract;
function comparisonTable({methods, reference}) {
  const narrow = matchMedia('(max-width: 1140px)');
  const metrics = ['Flat (%) ↓','PSNR ↑','LPIPS ↓','DINO ↑','R-DINO ↑','Reg. (%) ↑',
    'Rot. (%) ↑','Trans. (%) ↑','Disp. ↑','Flat (%) ↓','DINO ↑'];
  const tabs = [
    ['Similarity', [0,3,4]], ['Quality', [1,2]], ['Camera', [5,6,7,8]], ['Slow', [9,10]]
  ];
  const blocks = [
    ['8 fast clips · Frames', 0, 5], ['Fast clips · Camera path (VGGT)', 5, 9], ['5 slow clips', 9, 11]
  ];
  const heading = $('thead'), scores = $('#scores');
  let tab = 0;
  const buttons = tabs.map(([label],i) => {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.onclick = () => { tab = i; render(); };
    $('.metric-switch').append(btn);
    return btn;
  });
  function render() {
    const cols = narrow.matches ? tabs[tab][1] : metrics.map((_,i) => i);
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',i === tab));
    const spans = blocks.map(([text,start,end]) => {
      const count = cols.filter(i => i >= start && i < end).length;
      return count ? '<th scope="colgroup" colspan="'+count+'">'+text+'</th>' : '';
    });
    heading.innerHTML = '<tr><th rowspan="2" scope="col">Method</th>' + spans.join('') +
      '</tr><tr>' + cols.map(i=>'<th scope="col">'+metrics[i]+'</th>').join('')+'</tr>';
    scores.replaceChildren();
    function addRow(name, values, marks, type) {
      const row = scores.insertRow();
      row.className = type;
      row.innerHTML = '<th scope="row">' + name + '</th>';
      for (const i of cols) {
        const cell = row.insertCell();
        cell.textContent = values[i];
        cell.className = marks[i] || '';
        if (marks[i]) cell.title = marks[i] === 'best' ? 'Best' : 'Second best';
        if (i===5 || i===9) cell.classList.add('boundary');
      }
    }
    if (cols.includes(5)) addRow('Ground-truth video',reference,[],'reference');
    for (const m of methods) {
      if (m.group) {
        const row = scores.insertRow();
        row.className = 'group';
        row.innerHTML = '<th colspan="'+(cols.length+1)+'">'+m.group+'</th>';
      }
      addRow(m.name,m.values,m.marks,'method');
    }
  }
  narrow.addEventListener('change',render);
  render();
}
comparisonTable(paper.results);
const hero = $('.hero');
const nav = $('.nav');
const theme = $('#theme');
function showTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  theme.innerHTML = icon(dark ? 'sun' : 'moon');
  theme.title = 'Switch to ' + (dark ? 'light' : 'dark') + ' mode';
  theme.setAttribute('aria-label', theme.title);
}
theme.onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('pull-in-theme', root.dataset.theme); } catch {}
  showTheme();
  window.dispatchEvent(new Event('palettechange'));
};
showTheme();
const menu = $('#menu');
function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.innerHTML = icon(open ? 'x' : 'menu-2');
}
menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
nav.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
nav.classList.add('over');
new IntersectionObserver(([entry]) => nav.classList.toggle('over', entry.isIntersecting),
  {threshold: .94}).observe(hero);
const sectionWatch = new IntersectionObserver(entries => {
  for (const entry of entries) {
    for (const a of all('nav a')) {
      if (a.hash === '#' + entry.target.id) a.classList.toggle('active', entry.isIntersecting);
    }
  }
}, {rootMargin:'-20% 0px -79% 0px'});
all('.page section').forEach(s => sectionWatch.observe(s));
$('#copy').onclick = async () => {
  const code = $('pre code');
  let done = false;
  try { await navigator.clipboard.writeText(code.textContent); done = true; } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    done = document.execCommand('copy');
  }
  const button = $('#copy');
  button.innerHTML = done ? icon('check') + 'Copied' : 'Text selected';
  setTimeout(() => button.innerHTML = icon('copy') + 'Copy BibTeX', 1800);
};

// Media time drives the pictures and telemetry, including while seeking.
const players = [];
let enlarged = null;
function player(root, video, controls, draw, modal = false) {
  const play = $('.play', controls);
  const slider = $('input', controls);
  const speed = document.createElement('select');
  speed.setAttribute('aria-label','Playback speed');
  speed.className = 'rate';
  for (const n of [.5, 1, 2]) speed.add(new Option(n+'×', n, n===1, n===1));
  speed.onchange = () => { video.defaultPlaybackRate = video.playbackRate = +speed.value; };
  $('.end',controls).after(speed);
  let clip, frame = 0, visible = false, wantsPlay = !reduced.matches;
  let pending = 0, start = 0, poster = new Image();
  const stamp = j => clip.formatTime ? clip.formatTime(j) : clock(j / clip.fps);
  function refresh(j = frame) {
    frame = clamp(j, 0, clip.frames - 1);
    slider.value = frame;
    scaleBar(slider);
    $('time', controls).textContent = stamp(frame);
    slider.setAttribute('aria-valuetext', stamp(frame));
    const source = video.readyState >= 2 ? video : poster;
    if (source === video || poster.naturalWidth) draw(source, frame, clip);
  }
  function mark() {
    playIcon(play, !video.paused, 'video');
  }
  function cancel() {
    if (pending) {
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(pending);
      else cancelAnimationFrame(pending);
    }
    pending = 0;
  }
  function tick() {
    if (pending || video.paused) return;
    const onFrame = (_, info) => {
      pending = 0;
      const t = info ? info.mediaTime : video.currentTime;
      const j = Math.floor(t * clip.fps + .0001);
      if (info || j !== frame) refresh(j);
      tick();
    };
    pending = video.requestVideoFrameCallback ?
      video.requestVideoFrameCallback(onFrame) : requestAnimationFrame(onFrame);
  }
  function sync() {
    if (!visible || document.hidden || (!modal && enlarged)) {
      video.pause();
      return;
    }
    video.preload = 'auto';
    if (!video.hasAttribute('src')) video.src = 'assets/media/' + clip.id + '.mp4';
    if (wantsPlay) video.play().catch(mark);
    else video.pause();
  }
  function seek(j) {
    j = clamp(j, 0, clip.frames - 1);
    if (video.readyState) video.currentTime = j / clip.fps;
    else start = j;
  }
  function load(item, first = 0, playing = !reduced.matches) {
    cancel();
    clip = item;
    frame = 0;
    start = first;
    wantsPlay = playing;
    slider.max = clip.frames - 1;
    $('.end', controls).textContent = stamp(clip.frames - 1);
    video.muted = true;
    video.poster = 'assets/media/' + clip.id + '.jpg';
    poster = new Image();
    poster.onload = () => { if (video.readyState < 2) refresh(); };
    poster.src = video.poster;
    if (video.hasAttribute('src') || visible || modal) {
      video.src = 'assets/media/' + clip.id + '.mp4';
    }
    $('.media-error', root).hidden = true;
    mark();
    refresh();
    sync();
  }
  video.addEventListener('loadedmetadata', () => { if (start) seek(start); start = 0; });
  video.addEventListener('loadeddata', () => refresh(Math.round(video.currentTime * clip.fps)));
  video.addEventListener('seeked', () => {
    refresh(Math.floor(video.currentTime * clip.fps + .0001));
    tick();
  });
  video.addEventListener('play', () => { mark(); tick(); });
  video.addEventListener('pause', () => { mark(); cancel(); });
  video.addEventListener('error', () => { $('.media-error', root).hidden = false; mark(); });
  slider.oninput = () => { scaleBar(slider); seek(+slider.value); };
  play.onclick = () => { wantsPlay = video.paused; sync(); };
  if (!modal) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio > .05;
    sync();
  }, {threshold:[0, .05, .15]}).observe(root);
  const api = {
    load, seek, sync, redraw: () => refresh(), video, root, speed,
    show(on) {visible = on; sync();},
    get clip() {return clip;}, get frame() {return frame;},
    get playing() {return wantsPlay;}, set playing(v) {wantsPlay = v; sync();}
  };
  if (!modal) players.push(api);
  return api;
}
document.addEventListener('visibilitychange', () => {
  players.forEach(p => p.sync());
  if (enlarged) zoom.sync();
});

const canvas = $('#screen');
const context = canvas.getContext('2d', {alpha:false});
const divider = $('.handle');
const zone = $('.split-zone');
const route = paper.path.map(([x,y]) => [5 + x * .54, 30 + y * .54]);
const points = p => p.map(xy => xy.join(',')).join(' ');
$('#course').setAttribute('points', points(route));
let split = .5;
function positionAt(j) {
  const i = j / 4;
  const a = Math.floor(i), b = Math.ceil(i);
  const dot = route[a].map((v,k) => v + (route[b][k] - v) * (i-a));
  $('#position').setAttribute('cx', dot[0]);
  $('#position').setAttribute('cy', dot[1]);
  $('#traveled').setAttribute('points', points([...route.slice(0, a+1), dot]));
}
function paintHero(source, j, clip) {
  const w = canvas.width, h = canvas.height;
  const scale = hero.classList.contains('full') ?
    Math.min(w/clip.width, h/clip.height) : Math.max(w/clip.width, h/clip.height);
  const dw = clip.width * scale, dh = clip.height * scale;
  const x = (w - dw) / 2, y = (h - dh) / 2;
  context.fillStyle = '#06090d';
  context.fillRect(0, 0, w, h);
  context.save();
  context.beginPath();
  context.rect(0, 0, split*w, h);
  context.clip();
  context.drawImage(source, 0, 0, clip.width, clip.height, x, y, dw, dh);
  context.restore();
  context.save();
  context.beginPath();
  context.rect(split*w, 0, (1-split)*w, h);
  context.clip();
  context.drawImage(source, clip.width, 0, clip.width, clip.height, x, y, dw, dh);
  context.restore();
  $('#distance').textContent = track.distance[j].toFixed(1);
  positionAt(j);
  const sample = track.flat[Math.min(track.flat.length-1,Math.floor((j - track.prefix)/8)-1)];
  $('#collapsed').hidden = !sample?.[1];
  $('#phase').textContent = j <= track.prefix ? 'Real prefix' : 'Generated · ' + clock((j-track.prefix)/clip.fps);
}
const reel = player(hero, $('#reel'), $('#hero-controls'), paintHero);
const lead = paper.clips[0];
reel.load(lead, lead.cue * lead.fps);
new ResizeObserver(() => {
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  canvas.width = Math.round(canvas.clientWidth*dpr);
  canvas.height = Math.round(canvas.clientHeight*dpr);
  reel.redraw();
}).observe(hero);
function compare(p) {
  split = clamp(p, 0, 1);
  hero.style.setProperty('--split', 100*split + '%');
  hero.classList.add('touched');
  divider.setAttribute('aria-valuenow', Math.round(split*100));
  $('.native').hidden = split * zone.clientWidth < 136;
  $('.ours').hidden = (1 - split) * zone.clientWidth < 126;
  reel.redraw();
}
function drag(e) {
  const box = zone.getBoundingClientRect();
  compare((e.clientX - box.x) / box.width);
}
zone.onpointerdown = e => {
  if (e.button !== 0) return;
  zone.setPointerCapture(e.pointerId);
  hero.classList.add('dragging');
  drag(e);
};
zone.onpointermove = e => { if (zone.hasPointerCapture(e.pointerId)) drag(e); };
zone.onlostpointercapture = () => hero.classList.remove('dragging');
divider.onkeydown = e => {
  const dest = {ArrowLeft:split-.02, ArrowRight:split+.02, Home:0, End:1};
  if (e.key in dest) { e.preventDefault(); compare(dest[e.key]); }
};
$('#onset').style.left = (track.first * 100 / (lead.frames - 1)) + '%';
$('#first-flat b').textContent = clock(track.first / lead.fps);
$('#onset').onclick = $('#first-flat').onclick = () => {reel.playing = false; reel.seek(track.first);};
function full(on) {
  hero.classList.toggle('full', on);
  const expand = $('.expand', hero);
  expand.innerHTML = icon(on ? 'minimize' : 'maximize');
  expand.setAttribute('aria-label', on ? 'Exit expanded view' : 'Expand comparison');
  nav.inert = on;
  $('.page').inert = on;
  reel.redraw();
}
$('.expand', hero).onclick = () => full(!hero.classList.contains('full'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (hero.classList.contains('full')) full(false);
    toggleMenu(false);
  }
  if (e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,select,video[controls],[role=slider]')) return;
  if (!['Space','ArrowRight','ArrowLeft'].includes(e.code)) return;
  if (e.code === 'Space' && e.target.closest('button,a')) return;
  const centre = innerHeight/2;
  const p = enlarged ? zoom : players.find(item => {
    const r = item.root.getBoundingClientRect();
    return r.top <= centre && centre <= r.bottom;
  });
  if (!p) return;
  e.preventDefault();
  if (e.code === 'Space') p.playing = p.video.paused;
  else {
    p.playing = false;
    p.seek(p.frame + (e.code === 'ArrowRight' ? 1 : -1));
  }
});

// Wall and enlarged views use the same strip format. Phones stack complete tiles.
const captions = ['Ground truth','Native','Pull-in'];
const modal = $('#viewer');
const stage = $('#stage');
const wall = $('#wall');
function makeFilm(host, dialog = false) {
  const film = document.createElement('div');
  film.className = 'film';
  film.innerHTML = '<div class="strip"><video muted loop playsinline preload="none"></video></div>' +
    '<div class="transport"><button class="icon-btn play"></button><time></time>' +
    '<div class="scrub"><input type="range" aria-label="Seek video" min="0" step="1" value="0"></div>' +
    '<span class="end"></span></div><p class="media-error" hidden>H.264 playback unavailable.</p>';
  host.append(film);
  const strip = $('.strip', film);
  const controls = $('.transport', film);
  const p = player(film, $('video', strip), controls, (src, frame, clip) => {
    if (dialog || !phone.matches) return;
    all('canvas', strip).forEach((c,k) => {
      c.getContext('2d').drawImage(src, k*clip.width, 0, clip.width, clip.height, 0, 0, c.width, c.height);
    });
  }, dialog);
  if (!dialog) {
    const expand = document.createElement('button');
    expand.className = 'expand icon-btn';
    expand.innerHTML = icon('maximize');
    expand.setAttribute('aria-label','Enlarge comparison');
    expand.onclick = () => openViewer(p, -1);
    controls.append(expand);
    phone.addEventListener('change', p.redraw);
  }
  p.select = (clip, at, playing) => {
    film.style.setProperty('--cols', clip.cols);
    film.style.setProperty('--ratio', clip.cols*clip.width/clip.height);
    film.style.setProperty('--tile', clip.width/clip.height);
    p.video.setAttribute('aria-label',clip.model + ', ' + clip.sequence);
    all('.tile', strip).forEach(node => node.remove());
    captions.slice(-clip.cols).forEach((label, k) => {
      const btn = document.createElement('button');
      btn.className = 'tile';
      btn.style.gridColumn = k+1;
      btn.setAttribute('aria-label','Enlarge ' + label + ' · ' + clip.model + ' · ' + clip.sequence);
      btn.innerHTML = (dialog ? '' : '<canvas width="'+clip.width+'" height="'+clip.height+'"></canvas>') +
        '<span class="view-title">' + label + '</span>' + icon('zoom-in');
      btn.onclick = () => dialog ? mode(k) : openViewer(p, k);
      strip.append(btn);
    });
    p.load(clip, at, playing);
  };
  return p;
}
const zoom = makeFilm(stage, true);
function mode(k) {
  const film = zoom.root;
  const c = zoom.clip;
  $('.strip',film).classList.toggle('single', k >= 0);
  film.style.setProperty('--ratio', (k >= 0 ? 1 : c.cols)*c.width/c.height);
  film.style.setProperty('--pan', -100*k / c.cols + '%');
  all('#modes button').forEach((b,i) => b.setAttribute('aria-pressed', i === k+1));
}
function openViewer(p, k) {
  enlarged = p;
  players.forEach(item => item.sync());
  const c = p.clip;
  $('.viewer-title strong').textContent = c.model;
  $('.viewer-title small').textContent = c.sequence + ' · ' + c.speed;
  $('#modes').replaceChildren();
  ['All views',...captions.slice(-c.cols)].forEach((name,i) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => mode(i-1);
    $('#modes').append(b);
  });
  zoom.select(c,p.frame,p.playing);
  zoom.speed.value = p.speed.value;
  zoom.speed.onchange();
  mode(k);
  modal.showModal();
  zoom.show(true);
}
$('#close').onclick = () => modal.close();
modal.onclick = e => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
};
modal.onclose = () => {
  zoom.show(false);
  const parent = enlarged;
  parent.seek(zoom.frame);
  parent.speed.value = zoom.speed.value;
  parent.speed.onchange();
  parent.playing = zoom.playing;
  enlarged = null;
  players.forEach(p => p.sync());
};

const details = new Map();
function modelRow(clips) {
  const row = document.createElement('article');
  row.className = 'row';
  row.innerHTML = '<div class="row-head"><div><h3>' + clips[0].model +
    '</h3><p></p></div><div class="thumbs"></div></div>';
  (clips[0].kitti ? $('#drives') : wall).append(row);
  const p = makeFilm(row);
  function select(c, frame = c.cue * c.fps, playing) {
    row.dataset.clip = c.id;
    $('.row-head p',row).textContent = c.sequence + ' · ' + c.speed;
    all('.thumbs button',row).forEach(b => b.setAttribute('aria-pressed', b.dataset.id === c.id));
    p.select(c, frame, playing);
  }
  if (!clips[0].kitti) details.set(clips[0].model, (clip, frame, playing) => {
    select(clip, frame, playing);
    row.tabIndex = -1;
    row.focus({preventScroll:true});
    row.scrollIntoView({block:'start',behavior:'instant'});
  });
  if (clips.length > 1) clips.forEach(c => {
    const button = document.createElement('button');
    button.dataset.id = c.id;
    button.title = c.sequence;
    button.setAttribute('aria-label','Select ' + c.model + ' · ' + c.sequence);
    const short = c.sequence.replace('CARLA Town15 · ','').replace('Emerald Square · Route','Emerald')
        .replace('Unvanquished · ','').replace(' caption','');
    button.innerHTML = '<img loading="lazy" alt="" src="assets/media/' + c.id +
      '-thumb.jpg"><small>' + short + '</small>';
    button.onclick = () => select(c);
    $('.thumbs', row).append(button);
  });
  select(clips[0]);
}
const groups = new Map();
for (const clip of paper.clips.slice(1)) {
  const key = clip.model + clip.kitti;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(clip);
}
groups.forEach(modelRow);
