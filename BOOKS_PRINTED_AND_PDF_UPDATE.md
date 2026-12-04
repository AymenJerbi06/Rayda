# Rayda's new book and the PDF option for books — 3 December 2026

## What changed

- **New book, « تجلياتي 2027 » / « Tajalliyati 2027 »** (`livre-tajalliyati-2027`), in the Livres collection, first.
  - Printed book: 60 TND ("الثمن 60د"). PDF: "Tarif à confirmer" until Rayda gives its price.
  - Her text, word for word on the Arabic page; a French translation on the French page (`product-texts.mjs`). Her first
    sentence is the product description; her sentence before the three points heads them; the title is the book's name.
  - Gallery: one scene and four photos (in hands, on a desk, open on pages 2 and 3, on a bedside table), made in the
    user's ChatGPT from the real cover and pages. On every photo the real cover is laid onto the book (homography,
    relit to the photo's light); on the open book, the real pages 2 and 3 are laid onto the pages (curved warp).
    So every letter on the book is Rayda's. CreateUGC asked for a paid plan, so the scene was made in ChatGPT too.
- **Every book comes as « Livre imprimé » or « PDF »**, a second row of buttons ("Format" / "النسخة"):
  - « Votre excellence est votre choix »: the printed editions keep 35 / 42 / 45 TND; each PDF is "Tarif à confirmer".
  - The price, the line under the buttons and the delivery lines follow the format.
- **Checkout:**
  - The 7 TND delivery fee and the address are only asked when something is delivered (anything but a PDF).
  - A PDF in the cart adds a required email field; an order of PDFs only has no fee and no address.
  - Texts: "Le PDF vous est envoyé par e-mail après le paiement", in French and Arabic.
  - The cart and the admin's order lines say the edition and the format; the admin shows the email a PDF goes to.
  - The Arabic cart shows the editions in Arabic.
- **The Livres group** (home page, Boutique, header panel, menu) lists both books and opens the Livres collection
  instead of the first book's page. Its family photo still shows the first book's three editions.

## Files

- `src/catalog.js`, `src/catalog-ar.mjs`: the new book, `options.format` and `formatPrices` on both books, the collection.
- `src/commerce-core.js`: `priceBounds(product, variant, format)`, `needsDelivery`, `hasDigital`, `formatLabels`,
  the delivery fee only for delivered orders, `format` in cart lines.
- `src/commerce.js`: format buttons, price and lines per format, checkout fields per order, order lines with the format.
- `src/shop-pages.mjs`, `src/shop-pages-ar.mjs`: the format buttons and notes, delivery/PDF lines, checkout fields.
- `src/product-texts.mjs`, `src/product-pitch.mjs`: her text and the one-line pitch; order steps for books.
- `src/admin.js`, `src/admin-pages.mjs`: order lines with edition and format, the email.
- `src/build-guidance.mjs`: the Arabic edition names for the cart.
- `commerce.css`: rules appended at the end (hidden lines, format note).
- `test/catalog.test.mjs`: counts (25 products, 112 photos), the Livres card, two new tests.
- Photos: `assets/products/organized/livre-tajalliyati-2027-ugc.jpg`, `-ai-mains/bureau/ouvert/chevet.jpg`, and `480/`.

## Checks

- Tests: 41 of 42 pass; the one that fails needs the `backups/` folder, which isn't in git (it passes on the
  computer's copy).
- Local preview (port 4174): both book pages in French and Arabic, phone and desktop; the PDF switch; the checkout
  with a PDF-only cart (no address, no fee, email asked) and with a mixed cart (address, 7 TND, email).

## Still to confirm with Rayda

- The PDF prices (both books), and how the PDF is paid.
- The printed book's format and binding.

## How to undo

`git revert` this commit, then `npm run build`.
