// The homepage's chapters (24 November 2026, night), the script half of home.css:
// - the bar of chapters: it sticks under the hero, steps down when the site's header slides in, lights the chapter
//   on screen with a small leaf, and its chips bring a chapter to the top of the screen;
// - the shop's pieces in a row, with the families as filters (since 15 December 2026, evening; until then the shop
//   had two ways in, by family and by need, as tabs);
// - the clients' messages, one at a time: swipe, the arrows, or the keyboard;
// - since 9 December 2026, a calmer first screen: the bar of chapters only once the first screen has scrolled away,
//   and one wind for the leaves of the first screen and of the set of four under it.
// Plain script. Without it the page still reads top to bottom, with every piece of the shop in its row.
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var behavior = function () { return reduce.matches ? 'auto' : 'smooth'; };
  var rtl = document.documentElement.dir === 'rtl';
  var header = document.querySelector('.g-header');
  var guide = document.querySelector('[data-home-guide]');

  // Scroll so an element sits just under the bar. Going up, the site's header slides in too, so leave room for it.
  function bringUnderGuide(element, gap) {
    var top = element.getBoundingClientRect().top;
    var offset = (guide ? guide.offsetHeight : 0) + (gap || 14);
    if (top < 0 && header && header.classList.contains('is-floating')) offset += header.offsetHeight;
    window.scrollTo({ top: Math.max(0, window.scrollY + top - offset), behavior: behavior() });
  }

  /* ---------------- One wind for the first screen's leaves (9 December 2026) ---------------- */
  // The living leaf (src/leaf.js) tells the first screen when it takes a gust ('lf:gust'). The sprig on Rayda's photo
  // rustles a moment later, then the leaf icons one after another, as if the same wind crossed the section. Hovering
  // an icon stirs the living leaf, so the wind goes round. With reduced motion the living leaf does not run, so no
  // gust comes, and home.css stops these animations anyway. Since 15 December 2026 the icons are in « Bienvenue dans ma
  // boutique », under the first screen; the same wind still reaches them.
  var heroSection = document.querySelector('.h-front, .g-hero');
  if (heroSection) {
    // Phones: the first screen fills the screen under the header; home.css needs where it starts (--hero-top).
    // Read from the layout (offsetTop), so the opening animation or a scroll never changes it.
    var placeHero = function () {
      for (var y = 0, e = heroSection; e; e = e.offsetParent) y += e.offsetTop;
      heroSection.style.setProperty('--hero-top', Math.max(0, Math.round(y)) + 'px');
    };
    placeHero();
    window.addEventListener('load', placeHero);
    window.addEventListener('resize', placeHero, { passive: true });

    // Her portrait drifts a little slower than the page while it scrolls by (15 December 2026, night): the photo
    // seems to sit behind its frame, with some depth. Not for visitors who prefer less motion.
    var plateImage = heroSection.querySelector('.h-portrait-plate img');
    // The leaves round her photo (15 December 2026, night) drift with it: those behind a little slower than the page,
    // those in front a little faster, for some depth.
    var crown = heroSection.querySelector('.h-crown');
    if (plateImage && !reduce.matches) {
      var drifting = false;
      var drift = function () {
        drifting = false;
        var box = plateImage.parentNode.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight) return;
        var at = Math.max(-1, Math.min(1, (box.top + box.height / 2 - window.innerHeight / 2) / window.innerHeight));
        plateImage.style.setProperty('--drift', (at * -22).toFixed(1) + 'px');
        if (crown) {
          crown.style.setProperty('--drift-back', (at * -12).toFixed(1) + 'px');
          crown.style.setProperty('--drift-front', (at * 30).toFixed(1) + 'px');
        }
      };
      window.addEventListener('scroll', function () { if (!drifting) { drifting = true; window.requestAnimationFrame(drift); } }, { passive: true });
      drift();
    }

    var sprig = heroSection.querySelector('.h-sprig');
    var offersRow = document.querySelector('.h-offers');
    var timers = new Map();
    var rustle = function (element, delay, length) {
      if (!element) return;
      clearTimeout(timers.get(element));
      timers.set(element, setTimeout(function () {
        element.classList.remove('is-rustling');
        void element.getBoundingClientRect(); // so the animation starts again
        element.classList.add('is-rustling');
        timers.set(element, setTimeout(function () { element.classList.remove('is-rustling'); }, length));
      }, delay));
    };
    heroSection.addEventListener('lf:gust', function (event) {
      var power = event.detail && event.detail.power ? event.detail.power : .6;
      if (sprig) sprig.style.setProperty('--gust', Math.min(1.1, .5 + power * .5).toFixed(2));
      rustle(sprig, 260, 2000);
      if (crown) crown.style.setProperty('--gust', Math.min(1.2, .55 + power * .55).toFixed(2));
      rustle(crown, 180, 1900);
      rustle(offersRow, 520, 1800);
    });
    // The sprig's breeze rests while the first screen is out of sight or the tab is hidden, as the living leaf does
    // (home.css, .is-resting; 9 December 2026).
    if ('IntersectionObserver' in window) {
      var heroInView = true;
      var rest = function () { heroSection.classList.toggle('is-resting', !heroInView || document.hidden); };
      new IntersectionObserver(function (entries) {
        heroInView = entries[entries.length - 1].isIntersecting;
        rest();
      }).observe(heroSection);
      document.addEventListener('visibilitychange', rest);
    }
  }

  /* ---------------- The bar of chapters ---------------- */
  if (guide) {
    // The first screen itself.
    var hero = heroSection || guide.previousElementSibling;
    // Since 9 December 2026 the bar waits until the first screen has scrolled away, then slides in at the top
    // (home.css, .is-ready); the first screen stays calm. Without this script it stays where it was, under the hero.
    guide.classList.add('is-ready');
    var list = guide.querySelector('.h-guide-list');
    var chips = Array.prototype.slice.call(guide.querySelectorAll('[data-chapter]'));
    var chapters = chips.map(function (chip) { return document.getElementById(chip.getAttribute('data-chapter')); });
    var current = -2;
    var quietUntil = 0;
    var ticking = false;

    var light = function (index) {
      if (index === current) return;
      current = index;
      chips.forEach(function (chip, i) {
        chip.classList.toggle('is-active', i === index);
        if (i === index) chip.setAttribute('aria-current', 'location'); else chip.removeAttribute('aria-current');
      });
      // Keep the lit chip in view inside the bar when the chips run wider than the screen (back to the first one
      // above the chapters).
      var chip = chips[index];
      if (list.scrollWidth <= list.clientWidth) return;
      if (!chip) { list.scrollTo({ left: 0, behavior: behavior() }); return; }
      var box = chip.getBoundingClientRect(), frame = list.getBoundingClientRect();
      list.scrollTo({ left: list.scrollLeft + (box.left + box.width / 2) - (frame.left + frame.width / 2), behavior: behavior() });
    };

    var update = function () {
      ticking = false;
      guide.classList.toggle('is-stuck', !!hero && hero.getBoundingClientRect().bottom <= 0);
      if (header) document.documentElement.style.setProperty('--h-header', (header.classList.contains('is-floating') ? header.offsetHeight : 64) + 'px');
      if (Date.now() < quietUntil) return; // a chip was pressed: the page is travelling there, don't flicker on the way
      var line = window.innerHeight * 0.35;
      var index = -1;
      chapters.forEach(function (section, i) { if (section && section.getBoundingClientRect().top <= line) index = i; });
      light(index);
    };

    chips.forEach(function (chip, i) {
      chip.addEventListener('click', function (event) {
        var section = chapters[i];
        if (!section) return;
        event.preventDefault();
        quietUntil = Date.now() + (reduce.matches ? 0 : 900);
        light(i);
        // Land on the chapter's label (a chapter's box can start under the rounded corner of the one before).
        bringUnderGuide(section.querySelector('.g-eyebrow') || section, 30);
        if (history.replaceState) history.replaceState(null, '', '#' + section.id);
        section.setAttribute('tabindex', '-1');
        section.focus({ preventScroll: true });
      });
    });
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    // When the chips run wider than the screen, the strip fades at the edge where more are waiting.
    var edges = function () {
      var max = list.scrollWidth - list.clientWidth, at = Math.abs(list.scrollLeft);
      list.classList.toggle('more-start', max > 2 && at > 2);
      list.classList.toggle('more-end', max > 2 && at < max - 2);
    };
    list.addEventListener('scroll', edges, { passive: true });
    window.addEventListener('resize', edges);
    edges();
    if ('onscrollend' in window) window.addEventListener('scrollend', function () { quietUntil = 0; update(); });
    update();
  }

  /* ---------------- The shop's pieces, in a row (15 December 2026, evening) ---------------- */
  // The families above the row are filters: a family shows only its pieces, « Nouveautés » only the new ones and « Tout »
  // all of them; the row goes back to its start and says how many pieces it shows. On computers two arrows move the row
  // by about a screenful (the arrow at an end rests), and the row can be dragged with the mouse. « Nouveautés » in the
  // first screen, or an address ending in #nouveautes, opens the row on the new pieces and their « Nouveau » marks call
  // once. The older addresses /#creations and /#chemins land on the shop and on its three needs.
  // How it moves (flow.css): the filter chosen pops and its count with it; the pieces shown arrive one after another
  // along a small curve; an arrow pulls back before it pushes; a dragged row carries on a little when let go and comes
  // to rest on a piece.
  var rail = document.querySelector('[data-rail]');
  if (rail) {
    var railTrack = rail.querySelector('[data-rail-track]');
    var pieces = Array.prototype.slice.call(railTrack.querySelectorAll('[data-piece]'));
    var filterBar = document.querySelector('[data-rail-filters]');
    var filterButtons = filterBar ? Array.prototype.slice.call(filterBar.querySelectorAll('[data-filter]')) : [];
    var railCount = rail.querySelector('[data-rail-count]');
    var railPrev = rail.querySelector('[data-rail-prev]');
    var railNext = rail.querySelector('[data-rail-next]');
    var countWords = function (n) {
      return rtl ? (n === 1 ? 'قطعة واحدة للاكتشاف' : n + ' قطعة للاكتشاف') : n + (n === 1 ? ' pièce à découvrir' : ' pièces à découvrir');
    };
    var railTick = false;
    var railEdges = function () {
      railTick = false;
      var max = railTrack.scrollWidth - railTrack.clientWidth, at = Math.abs(railTrack.scrollLeft);
      railTrack.classList.toggle('more-start', max > 2 && at > 2);
      railTrack.classList.toggle('more-end', max > 2 && at < max - 2);
      railPrev.disabled = at <= 2;
      railNext.disabled = at >= max - 2;
    };
    var pick = function (filter, options) {
      options = options || {};
      var shown = 0, animate = options.animate && !reduce.matches;
      filterButtons.concat(pieces).forEach(function (element) { element.classList.remove('is-chosen', 'is-in'); });
      if (animate) void railTrack.offsetWidth; // so the pop and the arrivals start again
      filterButtons.forEach(function (button) {
        var on = button.getAttribute('data-filter') === filter;
        button.setAttribute('aria-pressed', String(on));
        if (on && animate) button.classList.add('is-chosen');
      });
      pieces.forEach(function (piece) {
        var on = filter === 'all' || (filter === 'new' ? piece.hasAttribute('data-new') : (' ' + piece.getAttribute('data-groups') + ' ').indexOf(' ' + filter + ' ') > -1);
        piece.hidden = !on;
        if (on) {
          piece.style.setProperty('--n', String(Math.min(shown, 7)));
          if (animate) piece.classList.add('is-in');
          shown++;
        }
      });
      railTrack.scrollLeft = 0;
      if (railCount) railCount.textContent = countWords(shown);
      railEdges();
      // On phones the filters run wider than the screen: the chosen one comes into view.
      var chosen = filterButtons.filter(function (button) { return button.getAttribute('data-filter') === filter; })[0];
      if (chosen && filterBar.scrollWidth > filterBar.clientWidth + 2) {
        var box = chosen.getBoundingClientRect(), frame = filterBar.getBoundingClientRect();
        filterBar.scrollTo({ left: filterBar.scrollLeft + (box.left + box.width / 2) - (frame.left + frame.width / 2), behavior: options.animate ? behavior() : 'auto' });
      }
    };
    filterButtons.forEach(function (button) {
      button.addEventListener('click', function () { pick(button.getAttribute('data-filter'), { animate: true }); });
    });
    var move = function (direction) {
      railTrack.scrollBy({ left: Math.max(railTrack.clientWidth * .86, 200) * direction * (rtl ? -1 : 1), behavior: behavior() });
    };
    // Anticipation: the arrow pressed pulls back before it pushes the row.
    var push = function (button) {
      if (reduce.matches) return;
      button.classList.remove('is-pushed');
      void button.offsetWidth;
      button.classList.add('is-pushed');
    };
    railPrev.hidden = false;
    railNext.hidden = false;
    railPrev.addEventListener('click', function () { push(railPrev); move(-1); });
    railNext.addEventListener('click', function () { push(railNext); move(1); });

    // On a computer the row also follows the mouse, dragged as a phone's row is swiped. Let go, it carries on as far
    // as the mouse was going and comes to rest on a piece. A drag never opens the piece it started on.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var dragFrom = null, dragged = false, dragTrail = [];
      var dragRest = function () { railTrack.classList.remove('is-dragging'); };
      railTrack.addEventListener('dragstart', function (event) { event.preventDefault(); });
      railTrack.addEventListener('pointerdown', function (event) {
        dragged = false;
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        dragFrom = { x: event.clientX, left: railTrack.scrollLeft, id: event.pointerId };
        dragTrail = [{ x: event.clientX, t: event.timeStamp }];
      });
      railTrack.addEventListener('pointermove', function (event) {
        if (!dragFrom || event.pointerId !== dragFrom.id) return;
        var dx = event.clientX - dragFrom.x;
        if (!dragged) {
          if (Math.abs(dx) < 6) return;
          dragged = true;
          railTrack.classList.add('is-dragging');
          try { railTrack.setPointerCapture(event.pointerId); } catch (error) { /* the row still follows */ }
        }
        railTrack.scrollLeft = dragFrom.left - dx;
        dragTrail.push({ x: event.clientX, t: event.timeStamp });
        if (dragTrail.length > 5) dragTrail.shift();
      });
      var dragEnd = function (event) {
        if (!dragFrom || event.pointerId !== dragFrom.id) return;
        dragFrom = null;
        if (!dragged) return;
        var first = dragTrail[0], last = dragTrail[dragTrail.length - 1];
        var speed = last.t > first.t && event.timeStamp - last.t < 120 ? (last.x - first.x) / (last.t - first.t) : 0;
        var aim = railTrack.scrollLeft - speed * 240;
        var frame = railTrack.getBoundingClientRect();
        var pad = parseFloat(getComputedStyle(railTrack).scrollPaddingInlineStart) || 0;
        var rest = railTrack.scrollLeft, gap = Infinity;
        pieces.forEach(function (piece) {
          if (piece.hidden) return;
          var box = piece.getBoundingClientRect();
          var at = railTrack.scrollLeft + (rtl ? box.right - (frame.right - pad) : box.left - (frame.left + pad));
          if (Math.abs(at - aim) < gap) { gap = Math.abs(at - aim); rest = at; }
        });
        railTrack.scrollTo({ left: rest, behavior: behavior() });
        if ('onscrollend' in window) railTrack.addEventListener('scrollend', dragRest, { once: true });
        setTimeout(dragRest, 800);
      };
      railTrack.addEventListener('pointerup', dragEnd);
      railTrack.addEventListener('pointercancel', dragEnd);
      railTrack.addEventListener('click', function (event) {
        if (!dragged) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
      }, true);
    }
    railTrack.addEventListener('scroll', function () {
      if (!railTick) { railTick = true; window.requestAnimationFrame(railEdges); }
    }, { passive: true });
    window.addEventListener('resize', railEdges);
    if (filterBar) filterBar.hidden = false;

    // The new pieces, from the first screen's « Nouveautés » or an address ending in #nouveautes. Staging: while the
    // page comes to them, the other pieces have left the row, and the « Nouveau » marks call once, one after another.
    var shopSection = rail.closest('.h-shop');
    var stageTimer = 0;
    var showNew = function (animate) {
      pick('new', { animate: animate });
      window.requestAnimationFrame(function () { bringUnderGuide(filterBar || rail, 18); });
      if (!shopSection || reduce.matches) return;
      shopSection.classList.remove('is-showing-new');
      void shopSection.offsetWidth;
      shopSection.classList.add('is-showing-new');
      clearTimeout(stageTimer);
      stageTimer = setTimeout(function () { shopSection.classList.remove('is-showing-new'); }, 2600);
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-show-new]'), function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        if (history.replaceState) history.replaceState(null, '', '#nouveautes');
        showNew(true);
      });
    });
    if (location.hash === '#nouveautes') showNew(false); else pick('all');
    window.addEventListener('hashchange', function () { if (location.hash === '#nouveautes') showNew(true); });
  }

  /* ---------------- « Qui est Rayda ? », a story in five parts (15 December 2026, night) ---------------- */
  // One part at a time on the card. « Suivant » (always in the same place, so the thumb can keep pressing), « Retour »,
  // the five leaves on the stem, a swipe across the card, or the arrow keys move through her story. The new part
  // slides in from the side it comes from, its lines one after another, and its leaf opens; the stem grows to it. A
  // line says what comes next. At the last part, her story's page and the shop take the buttons' place. The first time
  // the card comes into view, its first part arrives the same way. Without this script the five parts follow one
  // another (flow.css).
  var story = document.querySelector('[data-story]');
  if (story) {
    var storySteps = Array.prototype.slice.call(story.querySelectorAll('[data-story-step]'));
    var storyLeaves = Array.prototype.slice.call(story.querySelectorAll('[data-story-go]'));
    var storyStem = story.querySelector('[data-story-stem]');
    var storyNav = story.querySelector('[data-story-nav]');
    var storyPrev = story.querySelector('[data-story-prev]');
    var storyNext = story.querySelector('[data-story-next]');
    var storyCount = story.querySelector('[data-story-count]');
    var storyUpNext = story.querySelector('[data-story-upnext]');
    var storyEnd = story.querySelector('[data-story-end]');
    var storyNames = storyLeaves.map(function (leaf, i) { var kicker = storySteps[i] && storySteps[i].querySelector('.h-story-kicker'); return kicker ? kicker.textContent.replace(/^\s*\d+\s*/, '') : ''; });
    var storyAt = 0, storySeen = 0;
    var replay = function (element, name) {
      if (reduce.matches || !element) return;
      element.classList.remove(name);
      void element.offsetWidth;
      element.classList.add(name);
    };
    var storyShow = function (index, quiet) {
      index = Math.max(0, Math.min(storySteps.length - 1, index));
      var way = index >= storyAt ? 1 : -1, last = storySteps.length - 1;
      var hadFocus = document.activeElement === storyNext;
      storyAt = index;
      storySeen = Math.max(storySeen, index);
      story.style.setProperty('--way', String(way));
      story.style.setProperty('--p', String(index / last));
      storySteps.forEach(function (step, i) {
        step.classList.toggle('is-current', i === index);
        if (i !== index) step.classList.remove('is-entering');
      });
      storyLeaves.forEach(function (leaf, i) {
        leaf.classList.toggle('is-seen', i <= storySeen);
        if (i === index) leaf.setAttribute('aria-current', 'step'); else leaf.removeAttribute('aria-current');
      });
      if (storyCount) storyCount.textContent = String(index + 1);
      storyPrev.disabled = index === 0;
      storyNext.hidden = index === last;
      story.classList.toggle('is-last', index === last);
      if (storyUpNext) {
        var upNextName = storyUpNext.querySelector('b');
        if (upNextName && index < last) upNextName.textContent = storyNames[index + 1];
      }
      if (!quiet) {
        replay(storySteps[index], 'is-entering');
        replay(storyLeaves[index], 'is-opening');
      }
      // « Suivant » goes away at the last part: the focus goes to her story's page, the first of the two links.
      if (index === last && hadFocus && storyEnd) {
        var first = storyEnd.querySelector('a');
        if (first) first.focus({ preventScroll: true });
      }
    };
    story.classList.add('is-live');
    storyStem.hidden = false;
    storyNav.hidden = false;
    if (storyUpNext) storyUpNext.hidden = false;
    storyNext.addEventListener('click', function () { storyShow(storyAt + 1); });
    storyPrev.addEventListener('click', function () { storyShow(storyAt - 1); });
    storyLeaves.forEach(function (leaf, i) { leaf.addEventListener('click', function () { if (i !== storyAt) storyShow(i); }); });
    // A swipe across the card, as on a phone's photos (the page still scrolls up and down).
    var swipeFrom = null;
    story.addEventListener('touchstart', function (event) {
      var touch = event.touches[0];
      swipeFrom = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
    }, { passive: true });
    story.addEventListener('touchend', function (event) {
      if (!swipeFrom) return;
      var touch = event.changedTouches[0], dx = touch.clientX - swipeFrom.x, dy = touch.clientY - swipeFrom.y;
      swipeFrom = null;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      storyShow(storyAt + ((dx < 0) !== rtl ? 1 : -1));
    }, { passive: true });
    story.addEventListener('keydown', function (event) {
      if ((event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') || (event.target.closest && event.target.closest('a'))) return;
      event.preventDefault();
      storyShow(storyAt + ((event.key === 'ArrowRight') !== rtl ? 1 : -1));
    });
    storyShow(0, true);
    // Staging: the first time the card comes into view, its first part arrives.
    if ('IntersectionObserver' in window && !reduce.matches) {
      var storyWatch = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        storyWatch.disconnect();
        if (storyAt === 0) { replay(storySteps[0], 'is-entering'); replay(storyLeaves[0], 'is-opening'); }
      }, { threshold: 0.35 });
      storyWatch.observe(story);
    }
  }

  /* ---------------- The clients' messages, one at a time ---------------- */
  var reviews = document.querySelector('[data-reviews]');
  if (reviews) {
    var track = reviews.querySelector('[data-reviews-track]');
    var cards = Array.prototype.slice.call(track.querySelectorAll('[data-review]'));
    var prev = reviews.querySelector('[data-reviews-prev]');
    var next = reviews.querySelector('[data-reviews-next]');
    var count = reviews.querySelector('[data-reviews-count]');
    var shown = 0;
    var settle = null;
    var steering = 0;

    // The frame takes the height of the message on show, so a short message leaves no gap under it.
    var fit = function () { if (cards[shown]) track.style.height = cards[shown].offsetHeight + 'px'; };
    var mark = function (index) {
      shown = index;
      count.textContent = String(index + 1);
      fit();
    };
    var go = function (index) {
      var target = cards[(index + cards.length) % cards.length];
      var box = target.getBoundingClientRect(), frame = track.getBoundingClientRect();
      steering = Date.now() + (reduce.matches ? 0 : 900);
      track.scrollTo({ left: track.scrollLeft + (box.left - frame.left), behavior: behavior() });
      mark(cards.indexOf(target));
    };
    prev.hidden = false;
    next.hidden = false;
    prev.addEventListener('click', function () { go(shown - 1); });
    next.addEventListener('click', function () { go(shown + 1); });
    // A swipe (or the keyboard inside the frame): when it settles, the message most in view is the one on show.
    // While the arrows are moving the frame, they decide.
    var nearest = function () {
      if (Date.now() < steering) return;
      var frame = track.getBoundingClientRect(), middle = frame.left + frame.width / 2, best = shown, distance = Infinity;
      cards.forEach(function (card, i) {
        var box = card.getBoundingClientRect(), gap = Math.abs(box.left + box.width / 2 - middle);
        if (gap < distance) { distance = gap; best = i; }
      });
      if (best !== shown) mark(best);
    };
    track.addEventListener('scroll', function () {
      clearTimeout(settle);
      settle = setTimeout(nearest, 90);
    }, { passive: true });
    track.addEventListener('scrollend', function () { steering = 0; nearest(); });
    // Opening a translation makes the message taller.
    track.addEventListener('toggle', fit, true);
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();
  }
}());
