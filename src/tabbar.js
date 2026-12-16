// The bar at the bottom of a phone's screen (15 December 2026, evening), the script half of tabbar.css
// (src/tab-bar.mjs draws it):
// - Menu opens the site's menu exactly as the header's Menu button does (src/guidance.js), and the focus comes back to
//   it when the menu closes;
// - the basket's count shows only when something is in it, and the bag nods when a piece is added (as the header's);
// - the tab of the page you are on brings you back to the top of the page, as in a phone's apps (the arrow back to the
//   top gives way to the bar on phones);
// - the bar steps aside while a field is being typed in, so it never sits on the phone's keyboard.
// Plain script. Without it the bar's links still work; the basket opens through commerce.js.
(function () {
  'use strict';
  var bar = document.querySelector('[data-tabbar]');
  if (!bar) return;

  var menuButton = bar.querySelector('[data-tab-menu]');
  var headerMenu = document.querySelector('.g-header .g-menu-toggle');
  var menu = document.getElementById('g-menu');
  if (menuButton && headerMenu && menu) {
    var fromBar = false;
    menuButton.addEventListener('click', function () {
      fromBar = true;
      headerMenu.click();
      menuButton.setAttribute('aria-expanded', 'true');
    });
    menu.addEventListener('close', function () {
      menuButton.setAttribute('aria-expanded', 'false');
      if (fromBar) { fromBar = false; menuButton.focus({ preventScroll: true }); }
    });
  }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  Array.prototype.forEach.call(bar.querySelectorAll('a.g-tab'), function (tab) {
    tab.addEventListener('click', function (event) {
      if (tab.pathname !== location.pathname || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
    });
  });

  var count = bar.querySelector('[data-selection-count]');
  var basket = count && count.closest('.g-tab');
  if (count) {
    var last = null;
    var show = function () {
      var n = parseInt(count.textContent, 10) || 0;
      count.hidden = n === 0;
      if (last !== null && n > last && basket) {
        basket.classList.remove('is-bumped');
        void basket.offsetWidth; // so the nod starts again
        basket.classList.add('is-bumped');
      }
      last = n;
    };
    if ('MutationObserver' in window) new MutationObserver(show).observe(count, { childList: true, characterData: true, subtree: true });
    show();
  }

  var typing = function (element) {
    if (!element || !element.tagName) return false;
    if (element.isContentEditable || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') return true;
    return element.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(element.type);
  };
  var mark = function () { document.body.classList.toggle('g-typing', typing(document.activeElement)); };
  document.addEventListener('focusin', mark);
  document.addEventListener('focusout', function () { setTimeout(mark, 0); });
}());
