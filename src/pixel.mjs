// Meta's Pixel, for Rayda's adverts on Facebook and Instagram (Aymen, 22 December 2026: « add it please, my client needs it »).
// The person who runs the adverts sent the base code and three events: AddToCart, InitiateCheckout and Purchase
// (src/commerce.js). His rule, and the checkout's promise: never a name, a phone number, an address, a birth date or a goal.
//
// - Each public page has the base code once, just before </head>. The admin has none.
// - `autoConfig` is off: by itself the Pixel also reports the buttons pressed and what a page says about itself.
// - Where personal details are typed (WITH_FORM), Meta's script does not run in the page but in an empty frame beside it: it
//   never sees the form, whatever is switched on in Meta's Events Manager. (Tried with Meta's real script on 22 December 2026:
//   with « automatic advanced matching » on and the code in the page, the first name, last name, phone, city and postcode typed
//   went to Meta, scrambled; from the frame, nothing.) The page opens the frame itself, as the host refuses to show its pages in
//   one, so the Pixel finds the page's address and cookies as usual. `fbq` works the same from the page.
// - No page markup inside the script: Base44 writes its own scripts just before the page's closing head tag, and must find only one.
// - A coaching request's page has none (PRIVATE): its address holds the client's key, and the Pixel reports addresses. Those
//   pages don't tell the next one where the visitor came from either.
// - A session in video's own page has none either: only the people who bought it open it.
// - It only runs on issolatej.com, so previews send nothing.
// - The visitor's choice (src/privacy.js) is kept in this browser: « oui » or « non ». In Europe it waits for a yes, told by the
//   clock's time zone; elsewhere it runs until a no, or a browser that asks not to be followed (Global Privacy Control).
//   Nothing is loaded for a no, so the <noscript> picture of the base code, which can't ask, is left out.
import { sessions } from './sessions.mjs';
import { sessionRoute } from './session-pages.mjs';

export const PIXEL_ID = '1044710715381900';
const WITH_FORM = ['checkout', 'contact', 'coaching', 'formations'];
const PRIVATE = ['coaching/paiement', 'coaching/confirmation'].concat(sessions.map(sessionRoute));
// The privacy page has the choice without the Pixel: whoever comes to say no is not measured there.
const WITHOUT = ['confidentialite'];
export const PIXEL_CHOICE = 'issolatej-mesure';
// Meta's own page on its cookies, for the privacy page.
export const META_COOKIES = 'https://www.facebook.com/policies/cookies/';

// The base code as Meta gives it, with one line added (`autoConfig`).
const baseCode = `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('set', 'autoConfig', false, '${PIXEL_ID}');
fbq('init', '${PIXEL_ID}');
fbq('track', 'PageView');`;

const inFrame = `var frame=document.createElement('iframe');
frame.title='';frame.setAttribute('aria-hidden','true');frame.style.display='none';
document.documentElement.appendChild(frame);
var w=frame.contentWindow,d=w.document;
d.open();d.close();
var code=d.createElement('script');code.text=${JSON.stringify(baseCode)};
(d.head||d.documentElement).appendChild(code);
window.fbq=function(){w.fbq.apply(w,w.JSON.parse(JSON.stringify([].slice.call(arguments))))};`;

// Time zones where the visitor is asked first: Europe, and the parts of European countries that lie elsewhere.
const ASKS = String.raw`/^(Europe|Arctic)\/|^Atlantic\/(Azores|Canary|Faroe|Madeira|Reykjavik)$|^Asia\/(Nicosia|Famagusta)$|^Africa\/Ceuta$|^Indian\/(Reunion|Mayotte)$|^America\/(Martinique|Guadeloupe|Cayenne|Marigot|St_Barthelemy|Miquelon)$/`;

/** What goes just before </head> of a public page (`page`: its route, the same in both languages). */
export function pixelHead(page) {
  if (PRIVATE.includes(page)) return '<meta name="referrer" content="strict-origin" /><meta name="robots" content="noindex, nofollow" />';
  // The visitor's choice, and whether to ask them first. src/privacy.js reads it too.
  const visitor = `var choice=null,zone='';
try{choice=localStorage.getItem('${PIXEL_CHOICE}')}catch(e){}
try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
var pixel=window.issolatejPixel={asks:${ASKS}.test(zone),on:false};`;
  if (WITHOUT.includes(page)) return `<script>
(function(){
${visitor}
})();
</script>`;
  return `<!-- Meta Pixel Code -->
<script>
(function(){
${visitor}
pixel.start=function(){
if(pixel.on||!/^(www\\.)?issolatej\\.com$/.test(location.hostname))return;
pixel.on=true;
${WITH_FORM.includes(page) ? inFrame : baseCode}
document.dispatchEvent(new Event('issolatej:pixel'));
};
var no=choice==='non'||(!choice&&navigator.globalPrivacyControl);
if(choice==='oui'||(!no&&!pixel.asks))pixel.start();
else if(!no){var s=document.createElement('script');s.src='/src/privacy.js';document.head.appendChild(s)}
})();
</script>
<!-- End Meta Pixel Code -->
`;
}
