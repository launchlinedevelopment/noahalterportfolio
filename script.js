'use strict';
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let moving = !reduced.matches;
try { moving = JSON.parse(localStorage.getItem('motion')) ?? moving } catch {}
const motionButton = $('.motion');
function setMotion(enabled) {
  moving = enabled;
  root.classList.toggle('still', !enabled);
  root.classList.toggle('play', enabled);
  if (!motionButton) return;
  motionButton.setAttribute('aria-pressed', String(enabled));
  motionButton.querySelector('span').textContent = enabled ? 'Motion on' : 'Motion off';
}
setMotion(moving);
motionButton?.addEventListener('click', () => {
  setMotion(!moving);
  try { localStorage.setItem('motion', JSON.stringify(moving)) } catch {}
});
reduced.addEventListener('change', e => setMotion(!e.matches));

const menu = $('.menu');
function closeMenu() { menu?.setAttribute('aria-expanded', 'false') }
menu?.addEventListener('click', () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true')));
document.addEventListener('click', e => { if (!e.target.closest('.menu')) closeMenu() });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
    closeMenu(); menu.focus();
  }
});
$('nav').addEventListener('focusout', e => { if (!$('nav').contains(e.relatedTarget)) closeMenu() });

const navItems = all('#links a').map(link => [link, $(link.hash)]);
function onScroll() {
  $('.progress').style.transform = 'scaleX(' + scrollY/Math.max(1,root.scrollHeight-innerHeight) + ')';
  $('header').classList.toggle('solid', scrollY > 24);
  navItems.forEach(([a, target]) => {
    const rect = target.getBoundingClientRect();
    a.classList.toggle('active', rect.top < innerHeight*.45 && rect.bottom > innerHeight*.45);
  });
}
onScroll();
addEventListener('scroll', onScroll, {passive:true});
addEventListener('resize', onScroll);
const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add('arrived');
  observer.unobserve(entry.target);
}), {threshold:.08});
all('.rise').forEach(el => observer.observe(el));

const roles = all('.roles span');
let index = 0;
if (roles.length) setInterval(() => {
  if (!moving || document.hidden || scrollY > $('.hero').offsetHeight) return;
  roles[index].className = 'past';
  index = (index + 1) % roles.length;
  roles[index].className = 'current';
  const old = roles[(index + roles.length - 2)%roles.length];
  if (old !== roles[0]) old.className = '';
}, 3250);

// Tilt each cover relative to its stationary wrapper.
all('.project').forEach(tile => {
  const button = tile.querySelector('button');
  tile.addEventListener('pointermove', e => {
    if (!moving || e.pointerType !== 'mouse') return;
    const box = tile.getBoundingClientRect();
    const x = (e.clientX-box.left)/box.width-.5;
    const y = (e.clientY-box.top)/box.height-.5;
    button.style.transform = 'rotateY('+ x*16 +'deg) rotateX('+ -y*16 +'deg) translateZ(12px)';
  });
  tile.addEventListener('pointerleave', () => button.style.transform = '');
});
const stages = all('.stage-buttons button');
const copies = all('.stage-copy>div');
stages.forEach((button, i) => button.addEventListener('click', () => {
  stages.forEach((item, j) => {
    item.setAttribute('aria-pressed', String(i === j));
    copies[j].setAttribute('aria-hidden', String(i !== j));
  });
  $('.cube').style.transform = i < 4 ? 'rotateY(' + (-90*i) + 'deg)' : 'rotateX(' + (i === 4 ? -90 : 90) + 'deg)';
}));
all('[data-open]').forEach(button => button.addEventListener('click', () => {
  document.getElementById(button.dataset.open).showModal();
}));
all('dialog').forEach(dialog => {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    const rect = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close();
  });
});
const viewer = $('#viewer'), shots = all('.shot');
let photo = 0;
function showPhoto(n) {
  photo = (n + shots.length) % shots.length;
  const source = shots[photo].querySelector('img');
  viewer.querySelector('img').src = source.src;
  viewer.querySelector('img').alt = source.alt;
  viewer.querySelector('span').textContent = (photo+1) + ' / ' + shots.length;
}
shots.forEach((shot,i) => shot.onclick = () => { showPhoto(i); viewer.showModal() });
viewer.querySelector('.prev').onclick = () => showPhoto(photo-1);
viewer.querySelector('.next').onclick = () => showPhoto(photo+1);
viewer.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') showPhoto(photo+1);
  if (e.key === 'ArrowLeft') showPhoto(photo-1);
});
let start = 0;
viewer.addEventListener('touchstart', e => start = e.touches[0].clientX, {passive:true});
viewer.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX-start;
  if (Math.abs(dx)>48) showPhoto(photo - Math.sign(dx));
}, {passive:true});

// Two transparent layers split the moving orbit at the portrait plane.
function orbit(scene) {
  const ctxs = ['#far','#near'].map(id => $(id).getContext('2d'));
  if (ctxs.includes(null)) return;
  const portrait = $('.portrait');
  let width, height, size, cx, cy, visible = true, raf, last = 0, phase = 0;
  let mx = 0, my = 0, x = 0, y = 0;
  const particles = Array.from({length:115}, () => [Math.random(),Math.random(),Math.random()]);
  function draw() {
    const small = innerWidth <= 700, radius = size*.54;
    const pitch = .225 + .035*Math.sin(phase*.6) + y*.05;
    const slope = -.36 + .04*Math.cos(phase*.5) + x*.045;
    const ox = cx + x*10, oy = cy + y*6;
    portrait.style.setProperty('--dx',x*-8+'px');
    portrait.style.setProperty('--dy',y*-6+'px');
    ctxs.forEach((ctx, front) => {
      ctx.clearRect(0,0,width,height);
      if (!front) {
        for (const [u,v,r] of particles) {
          const px = (u*1.24-.62)*size + ox, py = v*height + 8*Math.sin(phase+u*20);
          ctx.fillStyle = 'rgba(151,202,255,'+(.35+.24*Math.sin(phase+v*65))+')';
          ctx.beginPath();ctx.arc(px,py,r*1.3,0,7);ctx.fill();
        }
      }
      const gradient = ctx.createLinearGradient(ox-radius,0,ox+radius,0);
      ['#1e46f8','#518eff','#acdfff','#256aff','#78baff','#2958ff'].forEach((c,i) => gradient.addColorStop(i/5,c));
      ctx.globalCompositeOperation = 'lighter';
      const count = small ? 22 : 38;
      for (let k=0;k<=count;k++) {
        const s=k/count-.5;
        ctx.beginPath();
        for (let j=0;j<=84;j++) {
          const t = (j/84 + (front ? 0 : 1))*Math.PI;
          const wave = Math.sin(t*2+phase*.65+s*.85);
          const r = radius*(1+s*.22+.03*wave);
          const dx = Math.cos(t)*r, z = Math.sin(t)*r;
          const dy = z*pitch+dx*slope + s*radius*(.22*wave+.06) + Math.sin(t*3+phase)*radius*.036;
          const scale = 1/(1-z/(size*4));
          ctx.lineTo(ox + dx*scale,oy + dy*scale);
        }
        ctx.strokeStyle = gradient;
        ctx.globalAlpha = (.18+.35*(1-2*Math.abs(s)))*(front ? .85 : 1);
        ctx.lineWidth = k===count/2 ? 1.8 : .65;
        ctx.stroke();
        if (k===count/2) {
          for (const w of [6,16,36]) {
            ctx.globalAlpha = .45/Math.sqrt(w);
            ctx.lineWidth=w;
            ctx.stroke();
          }
        }
      }
      ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=1;
    });
  }
  function resize(){
    width = scene.clientWidth; height = scene.clientHeight;
    size = portrait.offsetWidth; cx = portrait.offsetLeft;
    cy = portrait.offsetTop + size*(innerWidth <= 700 ? .575 : .61);
    const ratio = Math.min(1.6,devicePixelRatio,2100/width);
    ctxs.forEach(ctx=>{
      ctx.canvas.width = width*ratio; ctx.canvas.height = height*ratio;
      ctx.scale(ratio,ratio);
    });
    draw();
  }
  function loop(now) {
    raf = 0;
    if (!visible || !moving || document.hidden) return;
    if (now-last>32) {
      phase += Math.min(60,now-last)/1150;
      x += (mx-x)*.09; y += (my-y)*.09;
      last=now;draw();
    }
    raf=requestAnimationFrame(loop);
  }
  function resume() { if (!raf && moving && visible) raf=requestAnimationFrame(loop) }
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;resume()}).observe(scene);
  document.addEventListener('visibilitychange',resume);
  motionButton.addEventListener('click',resume);
  reduced.addEventListener('change',resume);
  $('.hero').addEventListener('pointermove',e=>{
    if (e.pointerType === 'mouse') {mx = 2*e.clientX/width-1; my = 2*e.clientY/height-1}
  });
  $('.hero').addEventListener('pointerleave',()=>{mx=my=0});
  new ResizeObserver(resize).observe(scene);
  resize();resume();
}
if ($('.scene')) orbit($('.scene'));
