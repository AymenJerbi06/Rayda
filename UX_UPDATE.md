# The homepage in a visitor's order, and a bar at the bottom of phones — 15 December 2026 (evening)

Aymen's request, in short: the first section should carry less information. While you scroll, you discover the site: first what it holds, then the shop with its products, then what Rayda wrote, then the rest of the page as it is. On phones, add a bar with the shop, the basket and the rest, for a straightforward shop experience.

The site's look stays: the same colours (forest, cream and their tints, sage, green), the same typefaces, the same leaf, Rayda's photo untouched. What changes is the order and the way around.

**Built on the branch `ux-shop-first`. Not merged, not pushed, not published. To be previewed locally first.**

## The homepage, top to bottom

| # | Section | What it holds |
|---|---|---|
| 1 | The first screen | Her photo with its sprig, « LA BOUTIQUE DE RAYDA », the title, the one line on the pieces, and two buttons. « Voir la boutique » opens the Boutique. « Nouveautés » shows the number of new pieces in a sage round, with the leaf beside it, and opens the shop's row on them. The set of four and her welcome left the first screen. |
| 2 | Bienvenue dans ma boutique. | A new section on the cream her photo already fades into. One line on what the site holds, then the set of four: Boutique (the strongest), Coaching, Formations, Avis. Its rounded corner opens onto the shop. |
| 3 | La boutique · Les créations de Rayda. | The pieces themselves, all 25, in a row you swipe, with arrows on computers. They are the cards of the Boutique page, and the three new pieces come first, marked « Nouveau ». Above the row, the filters: Tout, Nouveautés, then the eight families, each with its family photo and its number of pieces. A line says how many pieces show. Under the row: « Toute la boutique », the three needs (Excellence scolaire, Abondance, Amour) and the line on the photos. |
| 4 | Le mot de Rayda | Her welcome in a calm section of its own, on the forest, with the leaf faint behind it. Every word she sent on 15 November is kept, in its three parts: the greeting (large), the middle, and her closing lines in sage. Her small round photo and her name sign it. Nothing is folded any more. |
| 5–8 | The rest, as it was | Coaching & formations, Qui est Rayda ?, Vos mots, Commander. Coaching now takes the leaf's shape: two opposite corners rounded. |

The bar of chapters (Boutique, Coaching, Rayda, Avis, Commander) still slides in at the top once the first screen has gone.

The new lines are « Bienvenue dans ma boutique. » with its sentence, the shop's intro, the filters' names and « Ou par besoin : », in French and in Arabic. Every other text comes from the site and from Rayda.

The new pieces are listed in `src/home-chapters.mjs` (`newArrivals`): Le Cash (14 December), the book Tajalliyati 2027 (3 December) and the Bottle of Love (21 November). When Rayda adds a piece, put its id at the front and take the oldest off. The number on the « Nouveautés » button follows by itself.

Old addresses still work: `/#chemins` lands on the three needs, `/#creations` and `/#boutique` on the shop, and `/#nouveautes` opens the row on the new pieces.

## The bar at the bottom of phones

- **On phones only:** Accueil, Boutique, Coaching, Panier (its count shows once something is in the basket) and Menu.
  - Forest like the header and footer.
  - The icons use the header's line.
  - The page you are on shows in sage, with the site's small leaf under it.
  - Arabic pages have the same bar, mirrored.
- **The phone's header** keeps only the wordmark and the language button. The bar holds the rest.
- **The bar is left off** the pages that have their own buttons at the bottom: a product page (its buy bar), the coaching booking (its step buttons), the checkout and the coaching payment. Those keep the header as it was.
- **How it behaves:**
  - Menu opens the site's menu, and Panier opens the basket.
  - The tab of the page you are on brings you back to the top, as in a phone's apps. So the green arrow back to the top gives way to the bar on phones.
  - The bar steps aside while you type in a field, so it never sits on the keyboard.
- **Tablets and computers** keep the header exactly as it was.

## Files

- `src/home-chapters.mjs`
  - the first screen's buttons (`heroActions`, `newArrivals`)
  - the welcome (`welcomeChapter`)
  - the new shop (`shopChapter`, `shopProducts`)
  - Rayda's word (`wordChapter`)
  - the set of four is now `siteShortcuts`
  - the small script that folded her welcome is gone
- `src/guidance-pages.mjs`, `src/guidance-pages-ar.mjs`
  - the homepage in the new order (her words stay in these files, word for word)
  - the bar in both page shells
  - the two new stylesheets and the new script
- `src/tab-bar.mjs` (new): the bar's markup and the pages without it.
- `src/tabbar.js` (new): Menu, the basket's count, the tab that goes back to the top, stepping aside while typing.
- `src/home.js`: the filters, the row and its arrows, and « Nouveautés » (the old two tabs are gone).
- `flow.css` (new, homepage only, after home.css): the first screen, the welcome, the shop, the word.
- `tabbar.css` (new, every page, before standout.css, which stays last): the bar and the phone header.
- `src/build-guidance.mjs`, `scripts/check-syntax.mjs`: the new files are copied and checked.
- `test/catalog.test.mjs`: the tests on the first screen, the shop and the groups now describe the new order, and a new test covers the bar and the new homepage.

## Checks

- **Tests:** catalogue tests 51/51 (one new), backend 28/28, functions 50/50, syntax and catalogue checks pass.
- **QA script**, on 15 pages (home, Boutique, a product, coaching, checkout, contact, formations, a path, Vos mots, À propos; Arabic home, Boutique, product, coaching, contact) at 375, 390, 768, 1024 and 1440 px: no sideways scroll, no broken image, no script error.
- **Clicked through by script on a phone**, 28 checks:
  - where the bar is and where it isn't, in both languages
  - the header with it
  - Menu opens and closes, and focus comes back
  - Panier opens the basket
  - the count shows after adding a piece
  - every filter and its count
  - « Nouveautés » from the first screen, and `/#nouveautes`
  - the tab that goes back to the top
  - the bar stepping aside while typing
  - the old addresses
  - the arrows on a computer, in French and in Arabic
- **Looked at** in French and Arabic at 320, 390, 768, 1024, 1280 and 1440 px, plus a phone recording.

## To undo

1. The files as they were are in `backups/before-ux-shop-first-2026-12-15/`. Copy them back over `src/` and `test/`, delete `flow.css`, `tabbar.css`, `src/tab-bar.mjs` and `src/tabbar.js`, and take the four new names out of `src/build-guidance.mjs` and `scripts/check-syntax.mjs`.
2. Or, since this round is its own branch: `git checkout main` (and `git branch -D ux-shop-first` to drop it).
3. Run `node build.mjs`, then `git checkout -- index.html`, then `npm test`.
