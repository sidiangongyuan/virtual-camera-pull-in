// One decoded frame supplies all thirteen views, including when a tile changes position.
(() => {
  'use strict';
  const clip = window.revisitClip;
  const root = $('.revisit-player');
  const controls = $('.transport', root);
  const paperFrame = $('#paper-frame');
  const main = $('.revisit-main', root);
  const grid = $('.revisit-grid', root);

  function tile(view, small) {
    const el = document.createElement(small ? 'button' : 'div');
    el.className = 'revisit-view';
    el.innerHTML = '<span class="revisit-label"><b></b><span></span></span>' +
      '<canvas aria-hidden="true"></canvas>';
    const canvas = $('canvas', el);
    const ctx = canvas.getContext('2d', {alpha:false});
    function show(item) {
      view = item;
      el.dataset.view = view.key;
      $('.revisit-label b', el).textContent = view.name;
      const score = $('.revisit-label span', el);
      score.textContent = view.score?.replace('-', '−') || '';
      if (view.score) score.title = 'DINO at 61.1 s of generation';
      if (small) {
        el.title = 'Compare ' + view.name;
        el.setAttribute('aria-label', el.title + ', DINO ' + view.score + ' at 61.1 seconds');
      }
      [canvas.width,canvas.height] = view.rect.slice(2);
    }
    show(view);
    return {
      el, show, get view() { return view; },
      paint(source) {
        ctx.drawImage(source,...view.rect,0,0,canvas.width,canvas.height);
      }
    };
  }

  const tiles = clip.views.map((view,i) => {
    const item = tile(view,i >= 3);
    (i < 3 ? main : grid).append(item.el);
    return item;
  });
  const selected = tiles[2];
  selected.el.setAttribute('aria-live','polite');
  const video = $('video',root);
  const panel = player(root,video,controls,(source,j)=>{
    for (const item of tiles) item.paint(source);
    paperFrame.classList.toggle('at-frame',j === clip.keyFrame && video.paused);
  });
  const at = j => ((clip.start - clip.prefix + j) / clip.fps).toFixed(1) + ' s';
  panel.load({...clip,formatTime:at},reduced.matches ? clip.keyFrame : 0);
  $('.revisit-tick',root).style.left = 100 * clip.keyFrame / (clip.frames - 1) + '%';
  paperFrame.onclick = () => {
    panel.playing = false;
    panel.seek(clip.keyFrame);
  };
  for (const item of tiles.slice(3)) {
    item.el.onclick = () => {
      const previous = selected.view;
      selected.show(item.view);
      item.show(previous);
      panel.redraw();
      if (root.getBoundingClientRect().top < $('.nav').offsetHeight) {
        root.scrollIntoView({block:'start',behavior:reduced.matches ? 'instant' : 'smooth'});
      }
    };
  }
})();
