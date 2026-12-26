'use strict';
(() => {
  const {poses, chunks, name} = window.trajectory;
  const view = $('#diagram');
  const ctx = view.getContext('2d');
  const slider = $('#radius');
  const toggle = $('#animate');
  const step = 4050;
  let chunk = 2, elapsed = reduced.matches ? 2800 : 0;
  let running = !reduced.matches, visible = false, replaying = false;
  let last = 0, pending = 0;
  const ease = x => x*x*(3-2*x);
  const mix = (a,b,t) => a+(b-a)*t;
  const heading = pose => Math.atan2(pose[3],pose[5]);
  $('#trace-name').textContent = name;

  // The overview and the inset share each camera's heading and projected centre.
  const glyph = '<path d="M-6 -6L9 0L-6 6Z" stroke-linejoin="round"/>';
  function mark(type, angle=0) {
    const ring = type==='sink' ? '<circle r="10.8" stroke-width="1.4"/>' : '';
    const shape = type==='far' ? '<path d="M-12 0H12" stroke-dasharray="5 4"/>' : glyph;
    return `<svg viewBox="-12 -12 24 24" aria-hidden="true" class="pose ${type}">
      <g transform="rotate(${angle})">${ring}${shape}</g></svg>`;
  }
  for (const item of all('.sim .legend span')) {
    item.insertAdjacentHTML('afterbegin',mark(item.className));
  }
  view.insertAdjacentHTML('afterend', `
    <div class="closeup">
      <div class="closeup-title">After pull-in <span id="closeup-radius"></span></div>
      <svg id="sphere" viewBox="-130 -130 260 260" role="img"
        aria-label="Magnified top view of memory cameras after pull-in"></svg>
      <div class="inspection">
        <div class="memory-choice">
          <button class="icon-btn" aria-label="Previous memory camera">${icon('chevron-left')}</button>
          <b id="memory-id"></b>
          <button class="icon-btn" aria-label="Next memory camera">${icon('chevron-right')}</button>
        </div>
        <div id="comparison"></div>
        <div id="orientation"></div>
      </div>
    </div>`);
  let selected = 10, detailKey = '';
  const points = new Map();

  // The radius constraint applies in 3D, before the orthographic overhead projection.
  function project(f, c, D) {
    const d = Math.hypot(f[0]-c[0],f[1]-c[1],f[2]-c[2]);
    const k = D/Math.max(D,d);
    return {d,far:d>D, target:[0,1,2].map(i => c[i]+k*(f[i]-c[i]))};
  }

  function detail(memories,c,D) {
    const key = [chunk,D,selected].join('/');
    if (key===detailKey) return;
    detailKey = key;
    const {sink} = chunks[chunk];
    const active = memories.at(-1);
    const angle = p => heading(p)*180/Math.PI;
    const type = m => m.index===sink ? 'sink' : 'bank';
    const at = m => [104*(m.target[2]-c[2])/D,104*(m.target[0]-c[0])/D];
    const [x,y] = at(active);
    const dots = memories.map(m => {
      const [u,v] = at(m);
      const role = m.far ? 'virtual' : type(m);
      const focus = m.index===selected;
      const halo = focus ? '<circle r="17" class="highlight"/>' : '';
      const ring = role==='sink' ? '<circle r="10.8"/>' : '';
      return `<g transform="translate(${u},${v})" data-frame="${m.index}"
                 class="pose ${role} ${focus?'selected':''}">
        ${halo}<circle r="11" stroke="none" fill="transparent"/>
        <g transform="rotate(${angle(m.pose)}) scale(${focus?1.22:.84})">${ring}${glyph}</g>
      </g>`;
    });
    $('#sphere').innerHTML = `
      <circle r="104" class="boundary"/>
      <path d="M0 0L${x} ${y}" class="spoke"/>
      <g transform="rotate(${angle(c)}) scale(1.65)" class="pose current">${glyph}</g>
      ${dots.join('')}`;
    $('#closeup-radius').textContent = 'D = '+D.toFixed(1)+' m';
    $('#memory-id').textContent = selected===sink ? 'Sink' : 'Bank · '+pad(selected);
    const before = type(active);
    const after = active.far ? 'virtual' : before;
    $('#comparison').innerHTML =
      `<span>${mark(before,angle(active.pose))}${active.d.toFixed(1)} m</span>
       ${icon('arrow-right')}
       <span>${mark(after,angle(active.pose))}${Math.min(active.d,D).toFixed(1)} m</span>`;
    $('#orientation').textContent = active.far ? 'Same orientation' : 'Inside D · unchanged';
  }

  function line(coords, color, size=1, dash=[], opacity=1) {
    ctx.save();
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.globalAlpha = opacity;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (const [x,y] of coords) ctx.lineTo(x,y);
    ctx.stroke();
    ctx.restore();
  }
  function circle([x,y],r,color,opacity=1) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fill();
    ctx.restore();
  }
  function ring([x,y],radius,color,size=1.4) {
    ctx.save();
    ctx.strokeStyle=color;
    ctx.lineWidth=size;
    ctx.beginPath();
    ctx.arc(x,y,radius,0,2*Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  function camera([x,y],pose,size,fill,stroke,outline=1.35) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(heading(pose));
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(size*1.22,0);
    ctx.lineTo(-size*.82,-size*.83);
    ctx.lineTo(-size*.82,size*.83);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = outline;
    ctx.stroke();
    ctx.restore();
  }
  function paint() {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio,2);
    if (view.width !== Math.round(w*dpr) || view.height !== Math.round(h*dpr)) {
      view.width = Math.round(w*dpr);
      view.height = Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const css = getComputedStyle(view);
    const color = key => css.getPropertyValue('--'+key).trim();
    const {anchor,sink,bank,recent} = chunks[chunk];
    const D = +slider.value;
    const c = poses[anchor];
    const memories = [sink,...bank].map(index => {
      const pose = poses[index];
      return {index,pose,...project(pose,c,D)};
    });
    if (!memories.some(m=>m.index===selected)) selected = bank[0];
    // Draw the inspected camera last so even coincident projections are selectable.
    memories.push(...memories.splice(memories.findIndex(m=>m.index===selected),1));
    detail(memories,c,D);
    const compact = w < 360;
    const progress = ease(clamp((elapsed - 650)/1560,0,1));
    const moving = elapsed > step-680 && chunk < chunks.length-1;
    const advance = moving ? ease((elapsed-(step-680))/680) : 0;
    const x0 = Math.min(-3,c[2]-D), x1 = Math.max(20.4,c[2]+D);
    const y0 = Math.min(-1.7,c[0]-D), y1 = Math.max(16.4,c[0]+D);
    const scale = Math.min((w-44)/(x1-x0),(h-65)/(y1-y0));
    const ox = w/2-(x1+x0)*scale/2, oy = h/2+13-(y1+y0)*scale/2;
    const xy = p => [ox+p[2]*scale,oy+p[0]*scale];
    const A = xy(c);
    const path = poses.map(xy);
    const r = D*scale;
    const dot = clamp(scale*.51,4.8,7.8);
    const grid = color('grid'), ink = color('sub'), blue = color('cur');
    const mint = color('active'), panel = color('panel'), orange = color('his');
    const red = color('far');
    ctx.lineCap='round';
    for(let i=ox%(2*scale); i<w; i+=2*scale) line([[i,0],[i,h]],grid,1,[],.59);
    for(let i=oy%(2*scale); i<h; i+=2*scale) line([[0,i],[w,i]],grid,1,[],.59);
    line(path.slice(0,anchor+1),ink,1.7,[],.68);
    line(path.slice(recent[0],anchor+1),orange,2,[],.85);
    circle(A,r,mint,.08);
    ring(A,r,mint);
    for (const {pose,far,target,index} of memories) {
      if (!far) continue;
      const start = xy(pose), end = xy(target);
      const focus = index===selected;
      line([start,end],red,focus?2:1.1,[4,4],focus?1:.55);
      if(focus) line([end,A],mint,1.5,[],.8);
    }
    for(const i of recent) camera(path[i],poses[i],dot,orange,panel);
    points.clear();
    for (const {index,pose} of memories) {
      const pt = xy(pose);
      points.set(index,pt);
      if (index===selected) ring(pt,dot*2.1,color('ink'));
      if (index===sink) ring(pt,dot*1.52,red);
      camera(pt,pose,dot,panel,red,1.8);
    }
    for (const {pose,far,target,index} of memories) {
      if (!far || !progress) continue;
      const point = xy(target.map((v,i) => mix(pose[i],v,progress)));
      if (index===selected) ring(point,dot*1.8,color('ink'));
      camera(point,pose,dot,mint,panel);
    }
    const ang = heading(c);
    const cone = [A];
    for(let i=-6;i<=6;i++) {
      const theta = ang+i*.091;
      cone.push([A[0]+Math.cos(theta)*dot*5.4,A[1]+Math.sin(theta)*dot*5.4]);
    }
    ctx.save(); ctx.fillStyle=blue; ctx.globalAlpha=.23;
    ctx.beginPath(); for (const pt of cone) ctx.lineTo(...pt); ctx.fill(); ctx.restore();
    circle(A,dot*1.8,blue,.18);
    camera(A,c,dot*1.38,blue,panel);
    if (moving) {
      const j = anchor+advance*5;
      const pt = path[Math.floor(j)].map((k,i)=>mix(k,path[Math.ceil(j)][i],j%1));
      line([...path.slice(anchor,Math.floor(j)+1),pt],blue,2.4);
      circle(pt,5,blue);
    }
    ctx.font = '500 '+(compact?10:12)+'px Mono, monospace';
    ctx.fillStyle=ink;
    ctx.fillText('TOP VIEW',15,21);
    const bar = 2*scale;
    line([[w-16-bar,18],[w-16,18]],ink,1.3);
    for (const v of [w-16-bar,w-16]) line([[v,15],[v,21]],ink,1.3);
    ctx.textAlign='right';
    ctx.fillText('2 m',w-24-bar,22);
    ctx.textAlign='left';
    $('#chunk').textContent='Chunk '+(chunk+1)+' / '+chunks.length;
    $('#metres').textContent=D.toFixed(1)+' m';
    $('#moved').textContent=memories.filter(m=>m.far).length+' / '+memories.length+' beyond D';
    view.dataset.anchor=anchor;
    view.dataset.projection=progress.toFixed(3);
    scaleBar(slider);
  }
  function schedule() {
    if (pending || !visible || (!running && !replaying)) return;
    pending = requestAnimationFrame(now => {
      pending = 0;
      if (!visible || (!running && !replaying)) return;
      const before = elapsed;
      elapsed += last ? Math.min(now-last,90) : 0;
      last=now;
      if (replaying && elapsed>=2300) replaying=false;
      if (elapsed>=step) {
        elapsed=0;
        chunk=(chunk+1)%chunks.length;
      }
      if (before===0 || elapsed<before || (elapsed>=650 && before<=2210) || elapsed>=step-680) paint();
      schedule();
    });
  }
  function play(on) {
    running=on;
    replaying=false;
    last=0;
    playIcon(toggle,running,'animation');
    schedule();
  }
  function jump(dir) {
    play(false);
    chunk=(chunk+dir+chunks.length)%chunks.length;
    elapsed=2400;
    paint();
  }
  function inspect(frame) {
    play(false);
    elapsed=2400;
    selected=frame;
    paint();
  }
  all('.memory-choice button').forEach((button,i)=>{
    button.onclick=()=>{
      const {sink,bank}=chunks[chunk];
      const ids=[sink,...bank];
      inspect(ids[(ids.indexOf(selected)+(i?1:-1)+ids.length)%ids.length]);
    };
  });
  $('#sphere').onclick=event=>{
    const mark=event.target.closest('[data-frame]');
    if(mark) inspect(+mark.dataset.frame);
  };
  function hit(event) {
    let nearest, distance=13;
    for(const [index,[x,y]] of points) {
      const d=Math.hypot(event.offsetX-x,event.offsetY-y);
      if(d<distance) {distance=d; nearest=index;}
    }
    return nearest;
  }
  view.onpointermove=event=>view.style.cursor=hit(event)==null?'default':'pointer';
  view.onclick=event=>{
    const frame=hit(event);
    if (frame!=null) inspect(frame);
  };
  $('#previous').onclick=()=>jump(-1);
  $('#next').onclick=()=>jump(1);
  toggle.onclick=()=>play(!running);
  $('#replay').onclick=()=>{
    elapsed=reduced.matches?2300:0;
    replaying=!reduced.matches;
    last=0;
    paint();
    schedule();
  };
  slider.oninput=()=>{
    play(false);
    elapsed=2400;
    paint();
  };
  new ResizeObserver(paint).observe(view);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    last=0;
    schedule();
  }).observe(view);
  window.addEventListener('palettechange',paint);
  play(running);
  paint();
})();
