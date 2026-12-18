// The phone's bar and header (15 December 2026), the script half of tabbar.css (src/tab-bar.mjs draws the bar):
// - the basket's count in the header: its number is copied to data-count, so a phone hides an empty basket's 0;
// - the bar is a pane of glass that takes the tone of what passes under it: light over the cream sections, forest
//   over the forest ones, so its words always read;
// - a soft pill sits under the tab of the page you are on, glides to a tab when you press it (the next page opens
//   behind the leaf curtain meanwhile), and to Menu while the menu is open; the icon pressed gives a small hop. The
//   glide is drawn pose by pose, as an animator would: the pill winds up the other way, stretches as it travels, lands
//   a little past the tab, squashed, and settles, while its leaf swings behind it on its stem (tabbar.css);
// - Menu opens the site's menu exactly as the header's Menu button does (src/guidance.js), and the focus comes back
//   to it when the menu closes;
// - the tab of the page you are on brings you back to the top of the page, as in a phone's apps;
// - the bar steps aside while a field is being typed in, so it never sits on the phone's keyboard.
// - while the page is scrolled down the bar draws itself in (its words go, its icons stay), so more of the page shows;
//   it comes back whole when the page is scrolled up, at its top, when the menu opens, under a mouse and with the keyboard.
// Plain script. Without it the bar's links still work and the basket opens through commerce.js.
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  Array.prototype.forEach.call(document.querySelectorAll('[data-selection-count]'), function (badge) {
    var mirror = function () { badge.setAttribute('data-count', (badge.textContent || '').trim() || '0'); };
    mirror();
    if ('MutationObserver' in window) new MutationObserver(mirror).observe(badge, { childList: true, characterData: true, subtree: true });
  });

  var bar = document.querySelector('[data-tabbar]');
  if (!bar) return;
  var tabs = Array.prototype.slice.call(bar.querySelectorAll('.g-tab'));
  var current = -1;
  tabs.forEach(function (tab, i) { if (tab.getAttribute('aria-current') === 'page') current = i; });

  var pill = bar.querySelector('.g-tab-pill');
  var canGlide = !!(pill && pill.animate);
  if (canGlide) bar.classList.add('has-glide');
  var gliding = null;
  // The pill's own transform at each pose (--at times its width, as in tabbar.css), so it ends where the CSS keeps it.
  var pose = function (x, sx, sy) { return 'translateX(' + x.toFixed(1) + 'px) scale(' + sx + ',' + sy + ')'; };
  var glide = function (from, to) {
    if (!canGlide || reduce.matches) return;
    // Its width as the CSS has it, to the fraction of a pixel (offsetWidth would round it, and the pill would hop a
    // pixel when the glide hands over to the CSS).
    var width = parseFloat(getComputedStyle(pill).width) || pill.offsetWidth;
    var sign = getComputedStyle(bar).direction === 'rtl' ? -1 : 1, x1 = to * width * sign;
    if (gliding) gliding.cancel();
    if (from < 0) {
      // From nowhere (a page with no tab of its own, opening the menu): the pill grows out of the tab.
      gliding = pill.animate([
        { transform: pose(x1, 0.6, 0.5), opacity: 0 },
        { transform: pose(x1, 1.06, 1.08), opacity: 1, offset: 0.6 },
        { transform: pose(x1, 1, 1), opacity: 1 }
      ], { duration: 380, easing: 'cubic-bezier(.22,.8,.26,1)' });
      return;
    }
    var x0 = from * width * sign, way = x1 > x0 ? 1 : -1, span = Math.abs(to - from);
    var stretch = Math.min(1.12 + span * 0.06, 1.3).toFixed(3);
    bar.style.setProperty('--swing', String(way));
    bar.classList.remove('is-gliding');
    void bar.offsetWidth; // so the leaf's swing starts again
    bar.classList.add('is-gliding');
    gliding = pill.animate([
      { transform: pose(x0, 1, 1), easing: 'cubic-bezier(.4,0,.6,1)' },
      // anticipation: it gathers itself the other way
      { transform: pose(x0 - way * 5, 0.92, 1.06), offset: 0.16, easing: 'cubic-bezier(.55,0,.35,1)' },
      // stretched while it travels, the more tabs it crosses the longer
      { transform: pose(x0 + (x1 - x0) * 0.55, stretch, 0.9), offset: 0.5, easing: 'cubic-bezier(.2,.7,.35,1)' },
      // a little past the tab, squashed as it lands
      { transform: pose(x1 + way * 4, 0.94, 1.07), offset: 0.78, easing: 'cubic-bezier(.35,0,.25,1)' },
      { transform: pose(x1, 1, 1) }
    ], { duration: 500 + span * 40 });
    gliding.onfinish = function () { gliding = null; };
  };
  if (pill) pill.addEventListener('animationend', function (event) { if (event.animationName === 'g-leaf-swing') bar.classList.remove('is-gliding'); });
  var shown = current;
  var slide = function (index) {
    var from = shown;
    shown = index;
    if (index < 0) { if (gliding) gliding.cancel(); bar.setAttribute('data-pill', 'off'); return; }
    bar.removeAttribute('data-pill');
    bar.style.setProperty('--at', String(index));
    if (from !== index) glide(from, index);
  };
  var hop = function (tab) {
    tab.classList.remove('is-picked');
    void tab.offsetWidth; // so the hop starts again
    tab.classList.add('is-picked');
  };
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function (event) {
      hop(tab);
      if (tab.tagName !== 'A' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (tab.pathname === location.pathname) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
        return;
      }
      slide(i);
    });
  });
  // Coming back with the browser's Back button, the pill is under this page's tab again.
  window.addEventListener('pageshow', function () { slide(current); });

  var menuButton = bar.querySelector('[data-tab-menu]');
  var headerMenu = document.querySelector('.g-header .g-menu-toggle');
  var menu = document.getElementById('g-menu');
  if (menuButton && headerMenu && menu) {
    var fromBar = false;
    menuButton.addEventListener('click', function () {
      fromBar = true;
      slide(tabs.indexOf(menuButton));
      headerMenu.click();
      menuButton.setAttribute('aria-expanded', 'true');
    });
    menu.addEventListener('close', function () {
      menuButton.setAttribute('aria-expanded', 'false');
      slide(current);
      if (fromBar) { fromBar = false; menuButton.focus({ preventScroll: true }); }
    });
  }

  // The tone: the colours under five points along the bar decide between the light and the forest glass (one point
  // alone would follow a small button or a badge passing under it).
  var channels = function (colour) {
    var m = /rgba?\(([^)]+)\)/.exec(colour);
    if (m) {
      var p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p.length > 3 ? p[3] : 1 };
    }
    m = /color\(srgb ([^)]+)\)/.exec(colour);
    if (m) {
      var q = m[1].split(/[\s/]+/).filter(Boolean).map(parseFloat);
      return { r: q[0], g: q[1], b: q[2], a: q.length > 3 ? q[3] : 1 };
    }
    return null;
  };
  var lightness = function (x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      // Not the bar itself, nor the leaf curtain that covers the page for a moment when it opens.
      if (bar.contains(stack[i]) || (stack[i].closest && stack[i].closest('.lf-curtain'))) continue;
      for (var e = stack[i]; e && e.nodeType === 1; e = e.parentElement) {
        var c = channels(getComputedStyle(e).backgroundColor);
        if (c && c.a >= 0.5) return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      }
      return null;
    }
    return null;
  };
  var ticking = false;
  var tone = function () {
    ticking = false;
    var box = bar.getBoundingClientRect();
    if (!box.width || !document.elementsFromPoint) return;
    var sum = 0, seen = 0;
    [0.12, 0.31, 0.5, 0.69, 0.88].forEach(function (at) {
      var l = lightness(box.left + box.width * at, box.top + box.height / 2);
      if (l !== null) { sum += l; seen++; }
    });
    if (seen) bar.classList.toggle('is-light', sum / seen > 0.55);
  };
  var ask = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(tone); } };
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  window.addEventListener('load', ask);
  // Once the curtain has lifted and the fonts are in, the page may sit differently under the bar.
  if ('MutationObserver' in window) new MutationObserver(ask).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ask);
  ask();

  // Drawn in while the page goes down (tabbar.css, .is-compact), whole again when it comes back up. A few pixels of
  // travel are needed each way, so a finger resting on the screen does not make it flicker; the bounce at the top and
  // at the foot of a phone's page is not a scroll.
  var lastY = Math.max(0, window.pageYOffset || 0), travelled = 0, held = false;
  // How much of the screen's foot the bar takes, for what must stop just above it (the coaching booking's step buttons,
  // coaching.css; 17 December 2026): read again whenever the pane changes shape or steps aside.
  var room = function () {
    var r = bar.getBoundingClientRect();
    var used = r.height && r.top < window.innerHeight ? Math.ceil(window.innerHeight - r.top) : 0;
    document.documentElement.style.setProperty('--g-tabbar-room', used + 'px');
  };
  room();
  window.addEventListener('resize', room);
  bar.addEventListener('transitionend', function (event) { if (event.target === bar) room(); });
  var compact = function (on) {
    if (bar.classList.contains('is-compact') === on) return;
    bar.classList.toggle('is-compact', on);
    ask();
    setTimeout(function () { ask(); room(); }, 420); // the pane has a new height: read what is under it again
  };
  var follow = function () {
    var y = Math.max(0, window.pageYOffset || 0), dy = y - lastY;
    lastY = y;
    if (!dy) return;
    if (y <= 24 || held || document.body.classList.contains('g-menu-open')) { travelled = 0; compact(false); return; }
    if (y >= document.documentElement.scrollHeight - window.innerHeight - 2) return;
    if ((dy > 0) !== (travelled > 0)) travelled = 0;
    travelled += dy;
    if (travelled > 28) compact(true);
    else if (travelled < -14) compact(false);
  };
  window.addEventListener('scroll', follow, { passive: true });
  bar.addEventListener('pointerenter', function (event) { if (event.pointerType === 'mouse') { held = true; compact(false); } });
  bar.addEventListener('pointerleave', function (event) { if (event.pointerType === 'mouse') held = false; });
  // Only for the keyboard: a finger's press also gives the focus, and a pane that changed shape under the finger between
  // its press and its release would lose the tap.
  bar.addEventListener('focusin', function (event) {
    try { if (event.target.matches(':focus-visible')) compact(false); } catch (error) { /* an older browser: it stays as it is */ }
  });
  if (menuButton) menuButton.addEventListener('click', function () { compact(false); });

  var typing = function (element) {
    if (!element || !element.tagName) return false;
    if (element.isContentEditable || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') return true;
    return element.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(element.type);
  };
  var mark = function () { document.body.classList.toggle('g-typing', typing(document.activeElement)); setTimeout(room, 360); };
  document.addEventListener('focusin', mark);
  document.addEventListener('focusout', function () { setTimeout(mark, 0); });
}());
