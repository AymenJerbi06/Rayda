// The leaf in motion, the script half of leaf.css: the curtain between pages, a loader for anything that takes a
// moment, and a bloom for confirmed orders and bookings. Other scripts reach it as window.IssolatejLeaf.
// Plain script, no dependencies. If it fails or the visitor prefers reduced motion, links and forms work as before.
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var curtain = document.querySelector('.lf-curtain');
  var template = curtain && curtain.querySelector('.lf-art');
  var leaving = false;

  // A copy of the leaf drawing, ready to animate.
  function art(extraClass) {
    if (!template) return null;
    var copy = template.cloneNode(true);
    if (extraClass) copy.setAttribute('class', 'lf-art ' + extraClass);
    return copy;
  }

  // Leaving for another page of the site: the curtain grows from the pressed link, then the page changes.
  function go(url, origin) {
    var target = new URL(url, location.href);
    if (!curtain || reduce.matches || leaving) { location.href = target.href; return; }
    leaving = true;
    var x = innerWidth / 2, y = innerHeight / 2;
    if (origin && typeof origin.clientX === 'number' && (origin.clientX || origin.clientY)) { x = origin.clientX; y = origin.clientY; }
    else if (origin && origin.getBoundingClientRect) { var box = origin.getBoundingClientRect(); x = box.left + box.width / 2; y = box.top + box.height / 2; }
    Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (dialog) { try { dialog.close(); } catch (e) { /* already closing */ } });
    root.style.setProperty('--lf-x', Math.round(x) + 'px');
    root.style.setProperty('--lf-y', Math.round(y) + 'px');
    root.classList.remove('lf-arrive', 'lf-intro');
    root.classList.add('lf-leave');
    try { sessionStorage.setItem('lf-nav', String(Date.now())); } catch (e) { /* the next page simply opens without the curtain */ }
    setTimeout(function () { location.href = target.href; }, 380);
  }

  function isPageLink(link) {
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download') || link.hasAttribute('data-no-curtain')) return false;
    var url;
    try { url = new URL(link.href, location.href); } catch (e) { return false; }
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return false;
    if (/\.[a-z0-9]{2,5}$/i.test(url.pathname) && !/\.html?$/i.test(url.pathname)) return false; // a picture or a file
    if (url.pathname.indexOf('/admin') === 0) return false;
    return !(url.pathname === location.pathname && url.search === location.search); // same page: a jump, not a new page
  }

  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest && event.target.closest('a[href]');
    if (!isPageLink(link) || reduce.matches || !curtain) return;
    event.preventDefault();
    go(link.href, event);
  });

  // Back and forward restore a page from memory: it must not come back covered.
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) { leaving = false; root.classList.remove('lf-leave', 'lf-arrive', 'lf-intro'); }
  });
  // Arriving: leaf.css lifts the curtain on its own; this only tidies up once it is gone.
  if (root.classList.contains('lf-arrive')) setTimeout(function () { root.classList.remove('lf-arrive'); }, 1000);

  // Opening the site (8 December 2026): leaf.css plays it on its own too. A tap, a click, a key or the wheel plays the
  // rest three times faster, for visitors in a hurry; once it is over, the class is tidied away.
  if (root.classList.contains('lf-intro')) {
    var hurry = function () {
      if (!curtain || !curtain.getAnimations) return;
      curtain.getAnimations({ subtree: true }).forEach(function (animation) { animation.playbackRate = 3; });
    };
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
      window.addEventListener(type, hurry, { capture: true, passive: true, once: true });
    });
    setTimeout(function () { root.classList.remove('lf-intro'); }, 1800);
  }

  // A loader: the leaf opening and closing, with a line saying what is on its way.
  function loader(label, onForest) {
    var box = document.createElement('div');
    box.className = 'lf-loader' + (onForest ? ' on-forest' : '');
    box.setAttribute('role', 'status');
    var drawing = art();
    if (drawing) box.appendChild(drawing);
    if (label) { var text = document.createElement('span'); text.textContent = label; box.appendChild(text); }
    return box;
  }

  // A bloom: the leaf grows above a confirmation message.
  function bloom(container) {
    if (!container || container.querySelector('.lf-bloom')) return;
    var holder = document.createElement('div');
    holder.className = 'lf-bloom';
    holder.setAttribute('aria-hidden', 'true');
    var drawing = art('lf-grow');
    if (!drawing) return;
    holder.appendChild(drawing);
    container.insertBefore(holder, container.firstChild);
  }

  // The basket: each time it opens, a small leaf grows beside its title (the drawer's content is redrawn on open).
  var basketTitle = document.getElementById('s-selection-title');
  if (basketTitle && template) {
    var mark = document.createElement('span');
    mark.className = 'lf-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.appendChild(art('lf-grow'));
    basketTitle.insertBefore(mark, basketTitle.firstChild);
  }

  // ---------- The homepage's leaf, alive (8 December 2026) ----------
  // The faint leaf behind the first words of the homepage keeps moving while the visitor reads: a light breeze, and
  // every few seconds a gust that runs up the stem, bottom leaf first. It answers them too. The pointer brushes the
  // leaves it passes and the branch leans towards it, like a plant towards the light. A tap or a click sends a gust
  // from that point, and a leaf right under it flies off on the wind while a new one opens in its place (a quick
  // stroke across a leaf does the same). Scrolling makes the leaves trail behind. It is the locked drawing, taken
  // apart by src/leaf-art.mjs; only its parts turn. It rests while the first screen is out of sight or the tab is
  // hidden, and visitors who prefer reduced motion keep the still drawing.
  function liveLeaf() {
    var holder = document.querySelector('.h-front .g-botanical, .g-hero-text .g-botanical');
    var hero = holder && holder.closest('.h-front, .g-hero');
    var still = holder && holder.querySelector('svg');
    if (!hero || !still || !template || reduce.matches || !window.requestAnimationFrame || !('IntersectionObserver' in window)) return;
    var ns = 'http://www.w3.org/2000/svg';
    // It grows only while a curtain still hides it: the opening (it lifts about 1 s after the page starts) or the
    // curtain between pages (about 0.5 s). Otherwise the visitor has already seen it, and it simply comes alive.
    var since = performance.now(), wait = -1;
    if (root.classList.contains('lf-intro') && since < 1300) wait = Math.max(0, Math.round(1050 - since));
    else if (root.classList.contains('lf-arrive') && since < 600) wait = Math.max(0, Math.round(450 - since));
    var svg = art(wait >= 0 ? 'lf-live lf-grow' : 'lf-live');
    var stem = svg.querySelector('.lf-stem');
    var leafGroup = svg.querySelector('g');
    var start = stem.getAttribute('d').match(/M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/) || [0, 206, 602];
    var baseX = +start[1], baseY = +start[2];
    // The branch turns around the foot of the stem; each leaf turns around the point where it meets the stem.
    var branch = document.createElementNS(ns, 'g');
    svg.insertBefore(branch, stem);
    branch.appendChild(stem);
    branch.appendChild(leafGroup);
    var leaves = [].map.call(leafGroup.querySelectorAll('.lf-leaf'), function (path) {
      var hinge = document.createElementNS(ns, 'g');
      leafGroup.insertBefore(hinge, path);
      hinge.appendChild(path);
      var origin = (path.getAttribute('style') || '').match(/transform-origin:\s*(-?[\d.]+)px\s+(-?[\d.]+)px/) || [0, 0, 0];
      return { path: path, hinge: hinge, px: +origin[1], py: +origin[2], a: 0, v: 0 };
    });
    var grown = wait < 0;
    holder.replaceChild(svg, still);
    holder.classList.add('lf-alive');
    if (!grown) {
      svg.style.setProperty('--lf-delay', wait + 'ms');
      setTimeout(function () { svg.classList.remove('lf-grow'); grown = true; }, wait + 2000);
    }
    // Where each leaf sits and which way it points, in the drawing's own units.
    leaves.forEach(function (leaf) {
      var box = null;
      try { box = leaf.path.getBBox(); } catch (e) { /* measured from its hinge below */ }
      var cx = box && box.width ? box.x + box.width / 2 : leaf.px;
      var cy = box && box.height ? box.y + box.height / 2 : leaf.py - 40;
      var dx = cx - leaf.px, dy = cy - leaf.py, reach = Math.sqrt(dx * dx + dy * dy) || 1;
      leaf.cx = cx; leaf.cy = cy; leaf.ux = dx / reach; leaf.uy = dy / reach; leaf.reach = reach;
      leaf.catches = Math.max(.3, -leaf.uy); // a leaf pointing up catches more of a sideways wind
    });
    var view = null;
    function measure() {
      var r = svg.getBoundingClientRect(), s = Math.min(r.width / 420, r.height / 610) || 1;
      view = { s: s, x: r.left + (r.width - 420 * s) / 2, y: r.top + (r.height - 610 * s) / 2, w: hero.getBoundingClientRect().width };
      return view;
    }
    function closest(x, y, scale) {
      var v = view || measure(), best = null, bestDistance = Infinity;
      leaves.forEach(function (leaf) {
        var dx = v.x + leaf.cx * v.s - x, dy = v.y + leaf.cy * v.s - y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < Math.max(26, leaf.reach * v.s * scale) && d < bestDistance) { best = leaf; bestDistance = d; }
      });
      return best;
    }

    var phi = 0, spin = 0, lean = 0; // the branch: its angle in degrees, how fast it turns, how far it leans
    var gusts = [], nextGust = 0, born = 0, glow = 0, lastGlow = '', flying = false, lastFlight = 0;
    var pointer = { x: 0, y: 0, vx: 0, vy: 0, t: 0, inside: false };
    var lastY = window.scrollY || 0, scrollSpeed = 0;
    var running = false, visible = false, frameId = 0, last = 0;

    function gust(power) {
      gusts.push({ at: performance.now() / 1000, length: 1.5 + Math.random() * .5, power: power });
      if (gusts.length > 4) gusts.shift();
      // The same wind reaches the other leaves of the first screen (the sprig on Rayda's photo and the leaf icons):
      // src/home.js listens (9 December 2026).
      try { hero.dispatchEvent(new CustomEvent('lf:gust', { detail: { power: power }, bubbles: true })); } catch (e) {}
    }
    function gustAt(t) {
      var sum = 0;
      for (var i = 0; i < gusts.length; i++) {
        var u = (t - gusts[i].at) / gusts[i].length;
        if (u > 0 && u < 1) { var s = Math.sin(Math.PI * u); sum += gusts[i].power * s * s; }
      }
      return sum;
    }

    // Each part is a spring pulled towards where the wind puts it: it overshoots a little and settles.
    function frame(now) {
      frameId = 0;
      if (!running) return;
      var dt = Math.min(.034, Math.max(.004, (now - last) / 1000));
      last = now;
      var t = now / 1000;
      if (!nextGust) { nextGust = t + 3; born = t; }
      if (t > nextGust) {
        gust(.65 + Math.random() * .4);
        nextGust = t + 5.5 + Math.random() * 4;
        // Now and then, for whoever stays a while, the wind takes a leaf by itself, and a new one opens.
        if (t - born > 12 && performance.now() - lastFlight > 22000 && Math.random() < .5) {
          var gone = leaves[5 + Math.floor(Math.random() * 5)];
          setTimeout(function () { fly(gone, breeze < 0 ? -1 : 1, -.6); }, 650);
        }
      }
      var breeze = Math.sin(t * .83) + .6 * Math.sin(t * 1.97 + 1.3) + .32 * Math.sin(t * 4.3 + .4);
      var y = window.scrollY || 0;
      scrollSpeed += ((y - lastY) / dt - scrollSpeed) * .3;
      lastY = y;
      var fade = Math.exp(-dt * 9);
      pointer.vx *= fade; pointer.vy *= fade;
      var leanTo = 0;
      if (pointer.inside && view) leanTo = Math.max(-1, Math.min(1, (pointer.x - (view.x + baseX * view.s)) / (view.w * .5))) * 3.2;
      lean += (leanTo - lean) * Math.min(1, dt * 2.5);
      spin += ((breeze * .55 + gustAt(t) * 3 + lean - phi) * 30 - spin * 2.6) * dt;
      phi += spin * dt;
      var speed = Math.sqrt(pointer.vx * pointer.vx + pointer.vy * pointer.vy);
      var brushing = view && speed > 20;
      // A slow pass still stirs the leaves, a quick one more, but not in proportion: (speed / 1400)^0.55.
      var stroke = brushing ? 1400 * Math.pow(speed / 1400, .55) / speed : 0;
      var radius = view ? 140 * view.s : 130, energy = 0;
      for (var i = 0; i < leaves.length; i++) {
        var leaf = leaves[i];
        var g = gustAt(t - i * .06); // the gust climbs the stem, bottom leaf first
        var to = (breeze * 1.8 + g * 10 + g * 8 * Math.sin(t * 31 + i * 1.9)) * leaf.catches;
        var push = leaf.ux * scrollSpeed * .3; // scrolling down, the leaves trail behind
        if (brushing) {
          var dx = pointer.x - (view.x + leaf.cx * view.s), dy = pointer.y - (view.y + leaf.cy * view.s);
          var near = Math.exp(-(dx * dx + dy * dy) / (2 * radius * radius));
          if (near > .01) push += 1.6 * near * stroke * (leaf.ux * pointer.vy - leaf.uy * pointer.vx);
        }
        leaf.v += ((to - leaf.a) * 125 - leaf.v * 3.4 + push) * dt;
        leaf.a += leaf.v * dt;
        if (leaf.a > 30 || leaf.a < -30) { leaf.a = Math.max(-30, Math.min(30, leaf.a)); leaf.v *= -.3; }
        energy += Math.abs(leaf.v);
        leaf.hinge.setAttribute('transform', 'rotate(' + leaf.a.toFixed(2) + ' ' + leaf.px + ' ' + leaf.py + ')');
      }
      branch.setAttribute('transform', 'rotate(' + phi.toFixed(2) + ' ' + baseX + ' ' + baseY + ')');
      // Stirred, it brightens a little, then fades back.
      var glowTo = Math.max(0, Math.min(1, (energy / leaves.length - 10) / 60));
      glow += (glowTo - glow) * Math.min(1, dt * (glowTo > glow ? 5 : 1.1));
      var shown = glow.toFixed(3);
      if (shown !== lastGlow) { holder.style.setProperty('--lf-glow', shown); lastGlow = shown; }
      frameId = requestAnimationFrame(frame);
    }
    function wake() {
      if (running || !visible || document.hidden || reduce.matches) return;
      running = true;
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    }
    function rest() {
      running = false;
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
    }

    // A leaf flies off on the wind, turning as it goes, while a new one opens in its place.
    function fly(leaf, dx, dy) {
      var now = performance.now();
      if (!grown || flying || now - lastFlight < 2400 || !svg.animate) return;
      flying = true;
      lastFlight = now;
      var copy = leaf.path.cloneNode(false);
      copy.removeAttribute('class');
      copy.removeAttribute('style');
      var inner = document.createElementNS(ns, 'g'), outer = document.createElementNS(ns, 'g');
      inner.setAttribute('transform', 'rotate(' + phi.toFixed(2) + ' ' + baseX + ' ' + baseY + ') rotate(' + leaf.a.toFixed(2) + ' ' + leaf.px + ' ' + leaf.py + ')');
      inner.appendChild(copy);
      outer.setAttribute('class', 'lf-drift');
      outer.setAttribute('fill', 'currentColor');
      outer.style.transformOrigin = leaf.cx + 'px ' + leaf.cy + 'px';
      outer.appendChild(inner);
      svg.appendChild(outer);
      var length = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / length, uy = dy / length;
      var turn = (ux < 0 ? -1 : 1) * (150 + Math.random() * 90), far = 150 + Math.random() * 60;
      var flight = outer.animate([
        { transform: 'translate(0px,0px) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + (ux * far * .45).toFixed(1) + 'px,' + (uy * far * .45 - 34).toFixed(1) + 'px) rotate(' + (turn * .35).toFixed(1) + 'deg)', opacity: 1, offset: .35 },
        { transform: 'translate(' + (ux * far).toFixed(1) + 'px,' + (uy * far * .6 + 150).toFixed(1) + 'px) rotate(' + turn.toFixed(1) + 'deg)', opacity: 0 }
      ], { duration: 1900, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' });
      flight.onfinish = flight.oncancel = function () {
        if (outer.parentNode) outer.parentNode.removeChild(outer);
        flying = false;
      };
      leaf.a = 0;
      leaf.v = 0;
      leaf.path.style.animation = 'none';
      void leaf.path.getBoundingClientRect();
      leaf.path.style.animation = 'lf-open 640ms var(--lf-spring) 1100ms both';
      var regrown = function () { leaf.path.style.animation = ''; leaf.path.removeEventListener('animationend', regrown); };
      leaf.path.addEventListener('animationend', regrown);
    }

    hero.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') return; // on a phone a finger scrolls; its taps are the click below
      var now = performance.now(), gap = (now - pointer.t) / 1000;
      measure();
      if (pointer.t && gap > 0 && gap < .1) {
        pointer.vx += ((event.clientX - pointer.x) / Math.max(gap, .008) - pointer.vx) * .5;
        pointer.vy += ((event.clientY - pointer.y) / Math.max(gap, .008) - pointer.vy) * .5;
        var speed = Math.sqrt(pointer.vx * pointer.vx + pointer.vy * pointer.vy);
        if (speed > 2500) { pointer.vx *= 2500 / speed; pointer.vy *= 2500 / speed; speed = 2500; }
        if (speed > 1700) {
          var swept = closest(event.clientX, event.clientY, .6);
          if (swept) fly(swept, pointer.vx, pointer.vy);
        }
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.t = now;
      pointer.inside = true;
      wake();
    });
    hero.addEventListener('pointerleave', function () { pointer.inside = false; });
    // A tap with a finger is told apart from a scroll by the browser itself: a scroll cancels the pointer. Taps are read
    // from the pointer events because some phones send no click for text that has no link on it.
    var press = null, lastTouchTap = 0;
    function onControl(target) { return target && target.closest && target.closest('a,button,input,select,textarea,label,summary'); }
    hero.addEventListener('pointerdown', function (event) {
      press = event.pointerType === 'mouse' || onControl(event.target) ? null : { x: event.clientX, y: event.clientY, t: performance.now() };
    });
    hero.addEventListener('pointercancel', function () { press = null; });
    hero.addEventListener('pointerup', function (event) {
      if (!press || event.pointerType === 'mouse') return;
      var moved = Math.abs(event.clientX - press.x) + Math.abs(event.clientY - press.y), quick = performance.now() - press.t < 600;
      press = null;
      if (moved < 14 && quick) { lastTouchTap = performance.now(); tap(event.clientX, event.clientY); }
    });
    hero.addEventListener('click', function (event) {
      if (onControl(event.target) || performance.now() - lastTouchTap < 800) return;
      tap(event.clientX, event.clientY);
    });
    function tap(x, y) {
      var v = measure();
      leaves.forEach(function (leaf) {
        // Each leaf is shaken away from the point: the nearer, the harder.
        var dx = v.x + leaf.cx * v.s - x, dy = v.y + leaf.cy * v.s - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var turn = (leaf.ux * dy - leaf.uy * dx) / d;
        if (Math.abs(turn) < .5) turn = turn < 0 ? -.5 : .5;
        leaf.v += 130 * turn * Math.exp(-(d * d) / (2 * 210 * 210));
      });
      spin += Math.max(-1, Math.min(1, (v.x + baseX * v.s - x) / 160)) * 16;
      gust(.5);
      var hit = closest(x, y, 1);
      if (hit) fly(hit, v.x + hit.cx * v.s - x, v.y + hit.cy * v.s - y - 40);
      wake();
    }
    // The two buttons under the welcome text, and the row of what the site offers, stir it too.
    [].forEach.call(hero.querySelectorAll('.g-actions a, .h-offers a, .h-front-actions a, .h-new-card'), function (link) {
      link.addEventListener('pointerenter', function () { gust(.5); wake(); });
      link.addEventListener('focus', function () { gust(.4); wake(); });
    });

    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) wake(); else rest();
    }).observe(hero);
    document.addEventListener('visibilitychange', function () { if (document.hidden) rest(); else wake(); });
    if (reduce.addEventListener) reduce.addEventListener('change', function (event) {
      if (!event.matches) { wake(); return; }
      rest();
      leaves.forEach(function (leaf) { leaf.a = leaf.v = 0; leaf.hinge.removeAttribute('transform'); });
      branch.removeAttribute('transform');
      holder.style.removeProperty('--lf-glow');
      lastGlow = '';
    });
  }
  try { liveLeaf(); } catch (e) { /* the still drawing stays as it is */ }

  window.IssolatejLeaf = { go: go, art: art, loader: loader, bloom: bloom };
}());
