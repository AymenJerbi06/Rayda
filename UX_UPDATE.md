# The homepage in a visitor's order, and a bar at the bottom of phones — 15 December 2026 (evening and night)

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

## The phone's header and the bar at the bottom (evening, reworked that night)

Aymen, that night: the language, the networks, the clients' words and the basket in the phone's header (the basket out of the bar); the header's buttons in a better style than the outlined rounds and the filled pill; the bar "glassy, almost transparent, reactive and stylish, going along with our style".

- **The phone's header:** the wordmark, then one capsule of four plain icons in the header's line:
  - the language (عر on the French pages, FR on the Arabic ones);
  - the networks (@), which open Instagram, Facebook and YouTube from their icon's corner;
  - « Avis », a speech bubble with a heart, to the clients' words;
  - the basket, whose count shows only once something is in it.
  - The cream « Boutique » pill left the phone's header: Boutique is in the bar.
  - On the pages without the bar, Menu joins the capsule.
  - Scrolling back up, the header that slides in is forest glass.
- **The bar, on phones only:** Accueil, Boutique, Coaching and Menu, on a floating pane of glass.
  - Over the forest sections it is forest glass with cream words; over the cream ones, cream glass with forest words. It reads what passes under it as you scroll.
  - A soft pill with the site's small leaf sits under the page you are on and glides to the tab you press.
  - Arabic pages have the same bar, mirrored.
- **The bar is left off** the pages that have their own buttons at the bottom: a product page (its buy bar), the coaching booking (its step buttons), the checkout and the coaching payment.
- **How it behaves:**
  - Menu opens the site's menu, and the focus comes back to it when the menu closes.
  - The tab of the page you are on brings you back to the top, as in a phone's apps. So the green arrow back to the top gives way to the bar on phones.
  - The bar steps aside while you type in a field, so it never sits on the keyboard.
- **Tablets and computers** keep the header exactly as it was.

## More of the leaf in the background (that night)

Aymen: more leaves in the background, on computers and phones, "but don't force that style". The same branch as everywhere on the site, in its faint tints (a shade darker on the creams, a shade lighter on the forest). They sit behind the words, one or two per section, at its edges, turned a little and cut by the section's border, so they seem to grow in from outside. Nothing moves, and nothing sits over a word.

| Section | Leaf |
|---|---|
| Bienvenue, the shop, Le mot de Rayda | already had theirs |
| Coaching & formations | top corner, on the deeper cream |
| Qui est Rayda ? | bottom corner, on the forest (on phones, top corner) |
| Vos mots | two: top corner and bottom corner |
| Commander | top corner (on phones, bottom corner) |
| The footer (homepage) | bottom corner, on the forest |

## How it moves (that night)

Aymen: "don't forget these concepts, so the website feels more interactive, better to use and better to navigate". Each move answers something the visitor did, or shows what changed. Nothing loops, and everything stops for visitors whose phone asks for less motion.

| Principle | Where you see it |
|---|---|
| Squash and stretch | An icon of the header, a tab, a filter, a door of the welcome or « Nouveautés » squashes when pressed. The bar's pill stretches as it travels and squashes as it lands. |
| Anticipation | The pill first gathers itself the other way. The row's arrows pull back before they push. The shop door's arrow pulls back before it goes. |
| Staging | « Nouveautés » brings the page to the new pieces alone, and their « Nouveau » marks call once, one after another. The networks open from their icon's corner. |
| Pose to pose | The pill's glide is drawn in five poses: rest, gathered, stretched, landed past the tab, settled. |
| Follow through | The pill's leaf swings behind it on its stem and comes to rest after it. A dragged row carries on a little and rests on a piece. |
| Slow in and slow out | Every move eases in and out of its poses. Rayda's word comes in its parts: her greeting, her words, her closing line, then her name. |
| Arcs | The leaf swings on its stem. The pieces a filter shows slide in while they rise, so each draws a small curve. |
| Secondary action | While « Avis » is pressed, its heart grows inside the squashed bubble. A tab's word follows its icon a beat later. The chosen filter's photo turns. |
| Timing | Pressing answers within 70 ms; moves last a quarter to two thirds of a second. On every page, the parts that come in as you scroll now arrive in about half a second, as the site's motion file already meant (they were taking 1.25 to 2 seconds, so a fast scroll showed empty space for a moment). |
| Exaggeration | An icon let go springs back past its size before it settles. The chosen filter pops, with its count. |
| Solid drawing | The bar's glass has a light along its top edge and a shade along its bottom one, so it reads as a pane with a thickness. The pill has its own edge light. |
| Appeal | The brand's colours, typefaces and leaf only. |
| Fitts's law, bigger hit areas | Each header icon can be hit 10 px above and below its round. Each tab is a whole quarter of the bar. Each piece's whole card opens it. |
| Hick's law | Four tabs and four header icons. |
| Miller's law | A thin line keeps « Tout » and « Nouveautés » apart from the eight families: two small groups, not ten pills in a row. |
| Doherty threshold | Something answers at once on every press, and a page is fetched as soon as its link is touched. |
| Postel's law | The row accepts a swipe, a trackpad, the arrows, the keyboard, and on computers a mouse drag. |
| Jakob's law | The tab bar at the bottom and the basket at the top right, where phone apps keep them. The tab of the page you are on goes back to the top. |
| Frequency of use | Boutique sits under the thumb. The new pieces come first in the row. |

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
- `src/tab-bar.mjs` (new): the bar's markup, the pages without it, and the « Avis » icon (`avisLink`).
- `src/tabbar.js` (new): Menu, the basket's count, the pill and its glide, the glass's tone, the tab that goes back to the top, stepping aside while typing.
- `src/home.js`: the filters, the row, its arrows and its mouse drag, and « Nouveautés » (the old two tabs are gone).
- `flow.css` (new, homepage only, after home.css): the first screen, the welcome, the shop, the word, the new leaves, and how they move.
- `tabbar.css` (new, every page, before standout.css, which stays last): the bar, the phone header, and how they move.
- `src/build-guidance.mjs`, `scripts/check-syntax.mjs`: the new files are copied and checked.
- `motion.css` (that night): its half-second entrances are written as `guidance.css` writes its slower ones, so they now apply.
- `test/catalog.test.mjs`: the tests on the first screen, the shop and the groups now describe the new order, and a new test covers the bar, the phone header, the line between the filters and the new homepage.

## Checks

- **Tests:** catalogue tests 51/51 (one new), backend 28/28, functions 50/50, syntax and catalogue checks pass.
- **QA script**, on 15 pages (home, Boutique, a product, coaching, checkout, contact, formations, a path, Vos mots, À propos; Arabic home, Boutique, product, coaching, contact) at 375, 390, 768, 1024 and 1440 px: no sideways scroll, no broken image, no script error.
- **Clicked through by script on a phone**, 28 checks:
  - where the bar is and where it isn't, in both languages
  - the header with it
  - Menu opens and closes, and focus comes back
  - the basket opens the basket (in the bar that evening, in the header that night)
  - the count shows after adding a piece, and an empty basket shows no 0
  - every filter and its count
  - « Nouveautés » from the first screen, and `/#nouveautes`
  - the tab that goes back to the top
  - the bar stepping aside while typing
  - the old addresses
  - the arrows on a computer, in French and in Arabic
- **Looked at** in French and Arabic at 320, 390, 768, 1024, 1280 and 1440 px, plus a phone recording.
- **That night, again:**
  - the tests above, the QA script on 7 pages at the 5 widths, and the 28 phone checks, updated for the new header and the 4-tab bar;
  - 31 motion checks, played with motion on and then with less motion: the pill's poses and where it ends, to the fraction of a pixel; the leaf's swing; a tab's hop; a pressed icon and the heart; the networks opening without a jump; the filter's pop and the pieces arriving one after another; the « Nouveau » call; Rayda's word in its parts; the arrow's pull; the mouse drag, which opens no piece; and nothing of it with less motion;
  - a piece's photo opens the piece, on a computer and on a phone;
  - after scrolling through 9 pages, in French and Arabic, on a phone and a computer, every part that comes in as you scroll has come in;
  - the header from 320 px, in both languages.
- **Fixed on the way:** on arriving, the bar read the leaf curtain as the page and stayed forest over the cream welcome. It now looks through the curtain and reads the page again once the curtain lifts.

## To undo

- **Only that night's round** (the header capsule, the glass bar with four tabs, the leaves, the motion): copy the files in `backups/before-phone-header-motion-2026-12-15/` back over the project, or `git revert` that night's commit on the branch.
- **Everything:**
  1. The files as they were are in `backups/before-ux-shop-first-2026-12-15/`. Copy them back over `src/` and `test/`, delete `flow.css`, `tabbar.css`, `src/tab-bar.mjs` and `src/tabbar.js`, and take the four new names out of `src/build-guidance.mjs` and `scripts/check-syntax.mjs`.
  2. Or, since all of this is its own branch: `git checkout main` (and `git branch -D ux-shop-first` to drop it).
- Then run `node build.mjs`, then `git checkout -- index.html`, then `npm test`.
