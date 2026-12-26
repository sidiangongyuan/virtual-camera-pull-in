// All four pairs use one elapsed clock. Native and pull-in share each decoded frame.
(() => {
  'use strict';
  const root = $('#overview');
  const slider = $('input',root);
  const toggle = $('.play',root);
  const duration = +slider.max;
  let elapsed = 0, running = !reduced.matches, active = false, pending = 0;
  let generation = 0;
  // The last Emerald frame starts at 9.75 s. Leave it available at the slider endpoint.
  const tiles = [['loci-022',17], ['astro-022',8], ['hy-018',10.5], ['min-002',5.75]]
    .map(([id,offset]) => {
      const clip = paper.clips.find(c=>c.id === id);
      const {model,sequence,speed,width,height,cols} = clip;
      const button = document.createElement('button');
      button.className = 'preview';
      button.setAttribute('aria-label', 'Go to ' + model + ', ' + sequence + ', ' + speed);
      button.innerHTML = '<span class="preview-head"><b>' + model + '</b>' +
        '<span>' + sequence.replace(' · Route ', ' ') + ' · ' + speed + '</span></span>' +
        '<span class="pair"><video aria-hidden="true" muted playsinline loop preload="none"></video>' +
        '<canvas width="' + 2*width + '" height="' + height + '"></canvas>' +
        '<span>Native</span><span>Pull-in</span><time></time></span>';
      $('#previews').append(button);
      const video = $('video',button);
      video.muted = true;
      video.poster = 'assets/media/' + id + '.jpg';
      const ctx = $('canvas',button).getContext('2d',{alpha:false});
      function draw(source) {
        ctx.drawImage(source,(cols-2)*width,0,2*width,height,0,0,2*width,height);
      }
      const poster = new Image();
      poster.onload = () => { if (!video.readyState) draw(poster); };
      poster.src = video.poster;
      video.onerror = () => {
        running = false;
        halt();
        $('.preview-error',root).hidden = false;
      };
      button.onclick = () => {
        const frame = Math.floor((offset+elapsed)*clip.fps + .0001);
        details.get(model)(clip, frame, running);
      };
      return {video,offset,clip,draw,time:$('time',button)};
    });

  function halt() {
    generation++;
    cancelAnimationFrame(pending);
    tiles.forEach(t=>t.video.pause());
  }
  function paint(t) {
    elapsed = clamp(t,0,duration);
    slider.value = elapsed;
    scaleBar(slider);
    $(':scope > .transport time',root).textContent = elapsed.toFixed(1) + ' s';
    for (const tile of tiles) {
      tile.draw(tile.video);
      tile.time.textContent = clock(tile.offset+elapsed);
    }
  }
  function play() {
    const version = generation;
    const onFrame = () => {
      if (generation !== version) return;
      const current = tiles.map(t=>t.video.currentTime-t.offset);
      const t = Math.min(...current);
      // A slow repaint can let the shortest strip loop before this callback.
      if (t >= duration || t < -1/16) return align(0);
      // Rejoin on a common frame after backgrounding or a decoder stall.
      if (Math.max(...current)-t > 1/16) return align(t);
      paint(t);
      pending = requestAnimationFrame(onFrame);
    };
    Promise.all(tiles.map(t=>t.video.play())).then(onFrame).catch(() => {
      if (generation !== version) return;
      halt();
      running = false;
      playIcon(toggle,false,'previews');
    });
  }
  function align(t) {
    halt();
    elapsed = t;
    if (!active || document.hidden || enlarged) return;
    const version = generation;
    for (const {video,clip,offset} of tiles) {
      if (!video.hasAttribute('src')) {
        video.preload = 'auto';
        video.src = 'assets/media/' + clip.id + '.mp4';
      }
      // A seek before loadedmetadata sets the default playback start position.
      video.currentTime = offset + t;
    }
    function ready() {
      if (generation !== version) return;
      if (tiles.some(({video})=>video.seeking || video.readyState < 2)) {
        pending = requestAnimationFrame(ready);
        return;
      }
      paint(t);
      if (running) play();
    }
    ready();
  }
  toggle.onclick = () => {
    running = !running;
    playIcon(toggle,running,'previews');
    align(elapsed);
  };
  slider.oninput = () => { scaleBar(slider); align(+slider.value); };
  playIcon(toggle,running,'previews');
  new IntersectionObserver(([entry])=>{
    active = entry.isIntersecting;
    align(elapsed);
  }).observe(root);
  document.addEventListener('visibilitychange',()=>align(elapsed));
  new MutationObserver(()=>align(elapsed)).observe(modal,{attributes:true,attributeFilter:['open']});
})();
