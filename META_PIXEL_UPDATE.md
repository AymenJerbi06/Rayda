# Meta's Pixel on the site (22 December 2026)

Rayda advertises on Facebook and Instagram with someone who asked for Meta's Pixel and three events. Aymen: « add it please, my client needs it ».
Nothing in the design or the orders changed: every page is the same but for one line in the footer.

## What Meta is told
| When | Event | With |
|---|---|---|
| a public page opens (French and Arabic) | `PageView` | nothing more |
| a piece's page opens (since 24 December) | `ViewContent` | the piece's id |
| a piece goes into the basket, « Commander » included | `AddToCart` | the piece's id |
| the checkout opens with something in the basket | `InitiateCheckout`, once | the pieces' ids, how many |
| the shop has taken an order, on delivery or by Wafa Cash | `Purchase` | the order's total, the pieces' ids, how many; the order's number as `eventID` |

Never a name, a phone number, an address, a birth date, a goal or a message.

## 24 December 2026: « Your Meta Pixel is not active », and what Meta blocks
The man who runs the adverts sent this warning: he wants the visitors' numbers and the cost of each purchase. Looked at on the live site, in a real browser, and in the
settings Meta serves for the Pixel (`connect.facebook.net/signals/config/1044710715381900`):

- **The site's side works.** Every page sends `PageView`, and the wallet's page counts for the custom conversion he made (1533365842025630).
- **Meta blocks two events for this Pixel:** `restrictedEventNames: ["AddToCart","InitiateCheckout"]`. The browser's console says it: « You are attempting to send a
  restricted event. The event was suppressed. Go to Events Manager to learn more. » On 22 December, before the site was published, that list was empty.
- **`Purchase` is not blocked.** A whole order on the local copy, with Meta's own script and settings of that day: `Purchase` leaves with the total and the order's number.
- **« Core setup » is on** (it already was on 22 December): Meta keeps only `https://issolatej.com` of each address, so audiences built on a page's address won't fill.
- **What can be done here:** `ViewContent` on the pieces' pages, a step Meta still counts between a visit and an order. The blocked events stay in the code: they start
  counting by themselves if Meta lifts the block. They must not be sent under other names: that would be going round Meta's rule, with Rayda's advertising account at stake.
- **What only the Pixel's owner can do,** in Events Manager › the dataset › Settings › Manage data source categories: see the category Meta chose, and ask for a review.

## Where it differs from what was asked, and why
- **The total goes in euros** (`EUR_PER_TND = 0.3` in `src/commerce.js`; 1 TND was 0.30 EUR on 22 December 2026). Meta's own script has no Tunisian dinar in its list of
  currencies: « Parameter 'currency' is invalid for event 'Purchase' ». Look at the rate again once a year.
- **Checkout, contact and coaching:** Meta's script runs in an empty frame, not in the page, so it never sees the form. Tried with the real script and « automatic advanced
  matching » switched on: in the page, the first name, last name, phone, city and postcode went to Meta (scrambled); from the frame, nothing.
- **`autoConfig` is off:** the buttons pressed and the page's details are not reported.
- **None on `/coaching/paiement/` and `/coaching/confirmation/`:** their address holds the client's key. None on the admin and the privacy page either.
- **Only on issolatej.com:** previews send nothing.
- **Left out:** the `<noscript>` picture, which can't respect a no (the shop needs JavaScript to order anyway).

## The visitor's choice
- A line in every footer (« Publicités mesurées avec le Pixel Meta · Confidentialité ») leads to `/confidentialite/` (`/ar/confidentialite/`), with a switch to turn it off.
- In Europe (told by the browser's time zone) a small card asks first, with two equal buttons. Elsewhere the Pixel runs until a no.
- A browser that asks not to be followed (Global Privacy Control) counts as a no.

## Files
`src/pixel.mjs` (the code in the head, the Pixel's number, which pages), `src/commerce.js` (`tellMeta`), `src/privacy-page.mjs`, `src/privacy.js`, `privacy.css`, the two page shells,
`src/build-guidance.mjs`, one line in `polish.css`, three tests in `test/catalog.test.mjs`.

- **Another Pixel:** change `PIXEL_ID` in `src/pixel.mjs`, then `npm run build`.
- **Checks:** 110 pages and three kinds of order in Chrome's, Safari's and Firefox's engines, with a stand-in for Meta; then with Meta's real script, its requests caught before
  they left. After Publish: Events Manager › Test events, or the « Meta Pixel Helper » extension.
- **Undo:** `git revert` the commit.
