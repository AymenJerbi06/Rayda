// The visitor's choice about Meta's Pixel (src/pixel.mjs), kept in this browser: « oui » or « non ».
// - In Europe the Pixel waits for a yes: a small card asks once, at the foot of the screen, with two equal buttons. Only
//   there is this script loaded on the ordinary pages (pixel.mjs asks for it).
// - On the privacy page, for everyone, the switch turns it off or on.
// Plain script, no dependencies.
(function () {
  'use strict';
  var KEY = 'issolatej-mesure';
  var pixel = window.issolatejPixel;
  var ar = document.documentElement.lang === 'ar';
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function keep(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* this page only */ }
    if (value !== 'non') return;
    // A no also takes back the Pixel's own cookies (_fbp, _fbc) from this browser.
    ['_fbp', '_fbc'].forEach(function (name) {
      ['', '; domain=' + location.hostname, '; domain=.' + location.hostname.replace(/^www\./, '')].forEach(function (domain) { document.cookie = name + '=; Max-Age=0; path=/' + domain; });
    });
  }

  function theSwitch(button) {
    var state = button.querySelector('[data-privacy-state]');
    function show() {
      var choice = read();
      var on = choice === 'oui' || (choice !== 'non' && !pixel.asks && !navigator.globalPrivacyControl);
      button.setAttribute('aria-checked', String(on));
      state.textContent = on ? button.dataset.on : choice !== 'non' && pixel.asks ? button.dataset.waiting : button.dataset.off;
      return on;
    }
    button.addEventListener('click', function () { keep(show() ? 'non' : 'oui'); show(); });
    show();
    button.hidden = false;
  }

  function ask() {
    var w = ar ? {
      label: 'قياس الإعلانات', title: 'هل نقيس إعلاناتنا؟', more: 'اعرفوا المزيد', no: 'رفض', yes: 'قبول', page: '/ar/confidentialite/',
      text: 'بموافقتكم، يخبرنا بكسل ميتا أي إعلانات أوصلتكم إلى هنا. ولا يصل إليه اسمكم ولا هاتفكم ولا أهدافكم.'
    } : {
      label: 'Mesure des publicités', title: 'Mesurer nos publicités ?', more: 'En savoir plus', no: 'Refuser', yes: 'Accepter', page: '/confidentialite/',
      text: 'Avec votre accord, le Pixel Meta nous dit quelles publicités vous amènent ici. Il ne reçoit ni votre nom, ni votre téléphone, ni vos objectifs.'
    };
    var style = document.createElement('link');
    style.rel = 'stylesheet'; style.href = '/privacy.css';
    var card = document.createElement('section');
    card.className = 'p-ask';
    card.setAttribute('aria-label', w.label);
    card.innerHTML = '<p class="p-ask-title">' + w.title + '</p><p>' + w.text + ' <a href="' + w.page + '">' + w.more + '</a></p><div><button type="button" data-no>' + w.no + '</button><button type="button" data-yes>' + w.yes + '</button></div>';
    function answer(value) { keep(value); if (value === 'oui') pixel.start(); card.remove(); }
    card.querySelector('[data-no]').addEventListener('click', function () { answer('non'); });
    card.querySelector('[data-yes]').addEventListener('click', function () { answer('oui'); });
    style.onload = function () { document.body.appendChild(card); };
    document.head.appendChild(style);
  }

  function ready() {
    if (!pixel) return;
    var button = document.querySelector('[data-privacy-switch]');
    if (button) theSwitch(button);
    else if (pixel.asks && !read()) ask();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
