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

The new pieces are listed in `src/home-chapters.mjs` (`newArrivals`): Le Cash (14 December), the book Tajalliyati 2027 (3 December) and the Bottle of Love (21 November). When Rayda adds a piece, put its id at the front and take the oldest off. (Since 16 December the bottle is no longer in the list, at her word: see the last section.) The number on the « Nouveautés » button follows by itself.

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

## Later that night: the buttons, the first screen, « Qui est Rayda ? »

Aymen, after seeing the pictures (« you did a great job overall »): he still did not like how the buttons were highlighted, « a light green, then a white background on it »; the first screen could be organised better, on phones first (Rayda's audience is on phones) and on computers too, the photo, the text, the buttons and the icons going together; and « Qui est Rayda ? » should not be paragraphs to read through but « a section where you keep pressing a button to keep reading », so the reader is always given something new (like the step-by-step guide on EDDFA's site, but with no questions).

- **The buttons, on every page.** The hard block of colour under them is gone, and so are the hover colours that turned buttons light green, then white or cream. A tap on a phone left that colour on the button, because phones keep « hover » on what was tapped.
  - A main button is now a leaf: two opposite corners rounded, the other two almost square. Its arrow sits in a small round at its end, the same arrow as on the pieces' cards. It is forest with cream letters on the creams, and sage with forest letters on the forest.
  - Pressed, it squashes and keeps its colour.
  - With a mouse, the leaf turns (its round corners change sides), its colour deepens a little, and the arrow leaves and comes back. It never turns white.
  - Second actions (« Ajouter au panier », « Découvrir les formations », « Écrire à Rayda »…) are the same leaf, tinted, with no outline.
  - Chips (the shop's families, « Ou par besoin », the chapters, the Boutique's collections) are tints, never white, with no outline. The chosen one is forest.
  - Product choices stay outlined, on a tint; the chosen one is forest with the leaf, with nothing under it.
- **The header on tablets and computers.** No more outlined pills. The language, the networks and the basket are plain words with their sage icon. Boutique is a small sage-tinted leaf, never white, and now comes after the basket.
- **The first screen, phones first.**
  - Her photo sits in a leaf-shaped plate, the same shape as the button, across the top on phones and beside the words on computers.
  - The new pieces sit on her photo, on a pane of the bar's glass: their three photos fanned like cards, « Nouveautés » and « 3 nouvelles pièces ». When the page opens they are dealt one after another. With a mouse they fan out, and a tap opens the shop on them.
  - Under the photo: the eyebrow, the title, the line, and one button, « Voir la boutique » (« Nouveautés » moved onto the photo).
  - The living leaf stays behind the words.
  - While the page scrolls, her photo drifts a little slower than its frame.
  - The sprig drawn over the old arch is gone. Her photo itself is untouched.
- **« Qui est Rayda ? » as a story in five parts.** Every word of hers is kept: her sentence; her mission, with the year she founded the brand (2017) drawn large; her method; the BaZi reading; her traditions.
  - One part at a time on a card. « Suivant » never moves, so the thumb can keep pressing, and a line says what comes next.
  - Each part slides in from its side, its lines one after another.
  - Five leaves on a stem show where you are and open as you go. A tap on a leaf goes to its part.
  - « Retour », a swipe across the card or the arrow keys move through it too.
  - At the last part, « Découvrir son parcours » and « Voir ses créations » take the buttons' place.
  - Her photo is a small round beside the title on phones, and a leaf-shaped plate on computers.
  - Without scripts, the five parts simply follow one another.
- **What it touched:** `standout.css` (the buttons, chips and choices, on every page), `tabbar.css` (the computer header), `flow.css` (the first screen, the story), `src/home-chapters.mjs` (`heroActions`, `newCard`, `raydaStory` and their words), both page shells (the first screen's markup and the story, her words passed word for word), `src/home.js` (the photo's drift, the story), `src/leaf.js` and `leaf.css` (the living leaf in the new first screen), `test/catalog.test.mjs` (tests 7, 24, 43, 45, 49 and 51 updated, one new test for the story).
- **Checked:**
  - the catalogue tests (52, one new), backend 28, functions 50, syntax and catalogue checks;
  - the QA script on 11 pages at 375, 390, 768, 1024 and 1440 px;
  - the 28 phone checks, the 31 motion checks, and 33 new ones for this round: the photo as a leaf, the new pieces on it and their link to the shop, a pressed button keeping its colour, the five parts one at a time with « Suivant » staying put, « Retour », the leaves, a swipe, the arrow keys, the last part's links and focus, Arabic, without scripts, with less motion, the computer header, the photo's drift, and the hover that never turns white;
  - every part that comes in on scroll comes in, on 9 pages in both languages;
  - looked at on phones, a tablet and computers, in French and in Arabic.
- **To undo only this round:** copy back the files in `backups/before-buttons-front-story-2026-12-15/`, or `git revert` its commit on the branch.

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

## Coaching in one session, and the phone's buy bar (15 December 2026, night)

- **Coaching:** Aymen: « The coaching is 1 hour and a half, and it's 100 dinars per session. » One session now, 1 h 30 at
  100 TND (`SESSION` in `src/coaching-core.js`); settings saved before, which list 30 minutes and 1 hour, take it
  instead (`currentSessions`), on the server, the page and the admin. The coaching page (its first lines show the price
  Rayda sets), the booking's first step, the homepage's door, the offers, the banner, Rayda's messages and the e-mails
  say 1 h 30 (« ساعة ونصف »). The admin's panel is « Séance et tarif ». Functions rebuilt.
- **The buy bar on phones:** near the end of a product page, the pieces of « Dans le même esprit » and the footer's last
  lines were drawn over the bar, so it looked see-through. The bar is fixed inside the product section, which keeps its
  own layer (for the leaf behind it): that section now sits above what follows (`z-index:3` on `.s-pdp`, `layers.css`),
  and the footer leaves room for the bar on phones.
- Checks: 52/52, backend 28/28, functions 50/50, QA on the homepages, the coaching pages and two product pages at five
  widths, and the bar probed at eight points down two product pages.
- To undo: `git revert` the two commits. Backups: `backups/before-coaching-90-2026-12-15/`, `backups/before-buybar-2026-12-15/`.

## Preview, not on main: her photo as a whole leaf on its branch (15 December 2026, night)

Aymen: « the photo in the very first section can be in the shape of a leaf, like the top of the leaf, and surrounding it
can be leaves ». A first try gave the photo a pointed top over straight sides; he saw that it looked like a mihrab, which
her audience would notice, and asked for a polished figure that feels like a whole leaf, part of the plant. On the
branch `leaf-portrait` only, waiting for his word.

- Her photo is one whole leaf, pointed at both ends and tilted, its tip towards the title (`src/portrait-leaf.mjs`,
  drawn by `scripts/draw-portrait-leaf.py`: a midrib that bends a little, a width that swells near the base and tapers
  to the tip, one side fuller). It is drawn in one box, 100 by 118, the shape of the photo's frame on every screen; the
  page passes the mask as `--leaf-photo` (mirrored in Arabic) and `flow.css` applies it.
- A thin sage line runs along its edge; from its base the branch it grows on bends round the end side with small leaves,
  and three of the plant's other leaves peek out from behind the photo; one light leaf lies over its edge. Once the
  curtain has lifted, the line and the branch grow out of the base and the leaves open as they are reached; then they
  breathe, drift with the photo while scrolling and rustle with the living leaf's gusts (`src/home.js`). Nothing moves
  with less motion. The dark band under the photo is gone (the card has its own glass).
- Phones: the first screen holds her photo, the title and « Voir la boutique » above the bar on every height tried (360
  to 430 wide, 548 to 844 tall, including Safari with its bars): the photo takes what the screen leaves (`svh`), and the
  line under the title comes after the button. « Nouveautés » sits over the lower part of the photo, centred by its
  margins (a `translate` there made Chrome send a tap on the card to the photo).
- Checks: 53/53 tests (one rewritten for the whole leaf), QA on both homepages and a product page at five widths, the 28
  phone checks, the motion checks, and the button above the bar at 16 phone sizes.
- Backups: `backups/before-leaf-photo-2026-12-15/`.
- To undo: stay on `main` (or delete the branch). If it is merged later: `git revert` its commits.

## Preview, not on main: the product page on computers, a language switch, a button that stays alive (15–16 December, night)

Aymen, after the whole-leaf photo:
- He first asked for a phone first screen that is green only, with a bouncing « scroll » cue, then dropped both: « just
  keep the animation for the button that says voir la boutique ». So the first screen is as in the whole-leaf round,
  and its button gathers itself, swells, catches a light and sends its arrow off and back every 4.6 s (`flow.css`, 1c).
  The small leaves sway in a layer of their own (a gust used to start their sway again after its wait, so they stood
  still most of the time), and the branch sways with them.
- « The icon of switching the languages isn't clear enough »: the switch shows both languages side by side, « FR » and
  « عر », the one being read lit by a sage pill; pressed, the pill glides to the other while the page changes
  (`tabbar.css`, `src/header.js`). In the phone's capsule, the computer's header and the menu.
- On a computer the product page was « a mess », with no button that follows: « this is the product, this is what it
  does, this is what it will provide you with, this is the price, add to cart, buy, and insist on it ». New stylesheet
  `buy.css` (product pages only, before `tabbar.css`), and two groups in the page's words (`src/shop-pages.mjs`,
  `src/shop-pages-ar.mjs`): `.s-buybox` and `.s-pdp-more`.
  - From 1025 px: the photos and what one reads on one side (how an order goes in three steps side by side, a client's
    word, the details); on the other, one card that follows the page: the piece, what it is, what it gives (said before
    its price), its price, the choices, « Commander » and « Ajouter au panier », delivery and payment. A card taller
    than the screen stops with its buttons in sight (`--buybox-h`, `src/commerce.js`); on a low screen it is drawn
    tighter so « Commander » is in the first screen (checked at 1280 × 720, 1366 × 768, 1440 × 900, 1920 × 1080).
  - From 701 px: once the buttons are out of sight, a bar comes up from the bottom with the piece's photo and name,
    its price, « Ajouter au panier » and « Commander » (the phone's bar, extended; phones keep theirs as it was).
  - « Commander » stays alive there too (a swell, a light, its arrow), and rests when pointed at.
- Checks: 55/55 tests (one new for the product page), backend 28/28, functions 50/50, QA on six product pages and the
  homepages at five widths, the bar's two buttons tried (basket opens, « Commander » reaches the checkout), the header
  from 320 px in both languages, the 28 phone checks.
- Backups: `backups/before-desktop-product-2026-12-15/`.
- To undo the product page: remove the `buy.css` link from the two page shells and its name from
  `src/build-guidance.mjs`; the two groups are plain blocks without it. Or `git revert` the commit.

## Preview, not on main: the leaf back around the card, and a header that fits beside the language switch (16 December 2026)

Aymen, of the product page on computers: « As much as I love the new styling of the desktop version, there is no leaves in the background, which makes me believe that this is another website … accommodate to our style ».

**Built on the branch `desk-bar`. Not merged, not pushed, not published.**

- **Why the leaf had gone:** before, the piece's name stood on the cream with the site's leaf behind it (`.s-pdp::before`, `layers.css`). The card to buy sat over that leaf, and the card's lane (the column it travels down) stayed plain cream.
- **One leaf on arrival** (`buy.css`, from 1025 px): the page's leaf stands behind the card with its tip above it, and beside it on wide screens; the card carries the same leaf inside, drawn from the same corner at the same size and as faint on the paper as the other is on the cream. At rest they read as one leaf with the card laid over it. The card then keeps its leaf while the page's goes by above it.
- **A second leaf at the foot of the card's lane**, turned the other way: it shows under and over the card as it follows the page.
- **The client's word** carries its leaf in its corner (the deeper beige, as the forest blocks carry theirs), and **the bar that follows** carries the lighter green one between the piece's name and its price.
- **They breathe:** the lane's leaves turn half a degree round the foot of their stem, slowly (11 s; the page's and the card's with the same animation, so they stay one leaf). Still for visitors who ask for less motion. They stay 8 px short of the screen's edge, so the breathing never makes the page scroll sideways.
- **Arabic:** everything mirrored. **Phones and tablets:** unchanged, except the bar's leaf from 701 px.
- **Found on the way and fixed:** the language switch added the night before (« FR / عر » side by side) is wider than the lone « عر ». On French pages the header ran past the screen by up to 10 px between 1025 and 1035 px and by up to 28 px between 1101 and 1135 px (a sideways scroll; `main` does not have it). Now (`tabbar.css`): the switch keeps closer sides from 701 px; between 1025 and 1060 px it goes without its globe and the header's controls sit a little closer; the basket's word waits for 1160 px and the networks' word for 1249 px. Checked at every width from 701 to 1500 px in both languages: no sideways scroll, and the header's last control keeps the same margin as the wordmark.
- **Files:** `buy.css`, `tabbar.css`, `test/catalog.test.mjs` (two new tests, one per change).
- **Checks:** 57/57 catalogue tests, backend 28/28, functions 50/50, syntax and lint; the QA script on 14 pages at five widths; with motion on, nothing reaches past the screen's side over a whole breath (five sizes, both languages); every focus outline in the card fits inside it (the card now clips what passes its edge); « Commander » still in the first screen at the same sizes, the card still follows, the bar's two buttons still work; the 28 phone checks, the 31 motion checks, the header from 320 px, « Voir la boutique » above the bar at 16 phone sizes.
- **Backups:** `backups/before-leaves-product-2026-12-16/` (`buy.css`, `tabbar.css`, `layers.css`, the test file, this note).
- **To undo the leaves:** delete the block « The leaf comes back around the card » at the end of `buy.css` (the page's own leaf returns behind the card, as before). **To undo the header fix:** delete the four `@media` lines under « On tablets and computers the pair is wider » in `tabbar.css`. Or `git revert` their commits.

## Preview, not on main: four scene photos for « Le Cash » (16 December 2026, night)

Aymen's request: the newest piece, « Le Cash », had only Rayda's two photos; use the photo pipeline for it like the other pieces.

**Built on the branch `cash-photos`, on top of `desk-bar`. Not merged, not pushed, not published.**

- **Made with** ChatGPT in Aymen's Chrome (no credits), in one chat named « Create Lucky Charm Photo », starting from Rayda's second photo (`billet-cash-02.jpg`) and a close crop of the bill in it.
- **The four photos**, in the uses her text names: slipped into a wallet by a hand (`billet-cash-ai-wallet.jpg`, the piece's first photo, so also its card in the shop and in « Nouveautés »), held between the fingers (`-ai-fingers`), on cream linen (`-ai-flatlay`), on an open notebook beside a pen, as an abundance cheque (`-ai-notebook`). Hands only, no face, no jewellery (a first wallet photo with a bracelet was redone with a bare wrist).
- **Read against her photo, on each one:** the four red « 808 » (one per corner), the large red « $ », the serial number LC 04727792 ★ twice, G7, FEDERAL RESERVE NOTE, ONE HUNDRED DOLLARS, THE UNITED STATES OF AMERICA, FRANKLIN. The banknote's two smallest lines (« THIS NOTE IS LEGAL TENDER… » and « SERIES 2009 A ») are only approximate, as expected from an image tool. Her two real photos therefore stay in the gallery, after the four, and the note under the gallery says so in both languages: « Les premières photos sont des mises en scène créées à partir des photos de Rayda ; les suivantes sont ses propres photos. »
- **The files on the branch are preview copies** (screen captures of ChatGPT's results, 885 × 1180, enlarged to the site's 1086 × 1448). The originals are still in the ChatGPT chat: saving them to the computer needs Aymen's yes. Once saved in `om Adem/ChatGPT photos (full size)`, they replace the preview copies under the same names.
- **Code:** `src/catalog.js` (`aiPhotos` on `billet-cash`, before its `ownPhotos`), `test/catalog.test.mjs` (112 photos; the bill's gallery order; only its page says that some photos are hers).
- **Checks:** catalogue tests 57/57 (on top of the leaves round), backend 28/28, functions 50/50, syntax and lint (112 photos). The piece's page in French and Arabic, both homepages and the shop at five widths: no sideways scroll, no broken image, no script error. The gallery steps through its six photos.
- **To undo:** `git checkout desk-bar` (the branch `cash-photos` holds only this), or restore `src/catalog.js` and `test/catalog.test.mjs` from `backups/before-cash-photos-2026-12-16/` and delete the eight `billet-cash-ai-*.jpg` files (four in `assets/products/organized/`, four in its `480/` folder).

## The site's own arrow on every phone, a bar that draws itself in, a checkout one step at a time (16 December 2026)

Aymen, from his iPhone on the live site, three things before the push:
1. the arrows of the pieces' cards and of the categories were « rendered in a way that does not match the overall style » (blue emoji squares), while the one in « Toute la boutique » was right;
2. « when I scroll down … the bar has to reduce in size to allow more content to be viewed … the length of the page »;
3. « make the buying experience … as smooth as possible, and learn from the section » that introduces Rayda (the story one reads by pressing a button), with the list of animation and usability principles he gave on 15 December.

**Built on the branch `smooth-buy`, on top of `cash-photos`.**

### 1. The arrow
- **Cause:** the pages write their arrow as the character U+2197. No typeface of the site holds it, so each device chose its own, and iPhones and iPads draw it as an emoji. The buttons were right because their arrow is a drawing (`--arrow-mark`, `standout.css`).
- **Fix:** a one-glyph font, « Issolatej Arrow », holds that character drawn exactly as the buttons' arrow (`scripts/draw-arrow-font.py` draws it; `assets/brand/issolatej-arrow.woff2`, 408 bytes). `guidance.css` (appended) declares it for that one character and names it second in each font stack, so every arrow of every page, written by the templates or by the scripts, is the same drawing on every device, in the colour and at the size of its text. It is inside the stylesheet (nothing to wait for), with the file as a second source.
- It is second in the stacks on purpose: the first family of a stack decides a line's measures in Safari, and that must stay Montserrat or DM Serif Display.
- The six buttons that wrote the arrow bare in their label (« Confirmer ma commande », « Découvrir les créations », and their Arabic) now hold it in their round, like every other button.
- It is the only character of the pages that a phone may draw as an emoji; a test keeps it so.
- **Not seen on a real iPhone from here:** the check is that Chromium draws all 290 arrows of 14 pages with the arrow font, at two sizes. Safari follows the same rule (a font of the stack that holds the character is used before any emoji), but the first look on the iPhone is Aymen's.

### 2. The bar
- While the page is scrolled down, the bar lets its words go and keeps its four icons: 66 px to 46 px on phones (70 to 46 on computers), the same width, the same place. It comes back whole as soon as the page is scrolled up, at the top of the page, when the menu opens, under a mouse and when the keyboard reaches it (`src/tabbar.js`, `.is-compact` in `tabbar.css`).
- A few pixels of travel are needed each way (28 down, 14 up), so it does not flicker under a resting finger; the bounce at the top and foot of a phone's page is ignored. Each icon keeps a 54 px height to press. The words stay in the page for screen readers.
- Found while testing: expanding the bar when a tab took the focus lost the tap on phones (the pane changed shape between the press and the release). It now expands on focus for the keyboard only.

### 3. The checkout, one step at a time
- The form's groups (you, the delivery, what the piece needs, the payment) show one at a time, as the story of Rayda does: a stem of leaves says where one is, « Continuer » keeps its place, « Ensuite : … » names what comes next, « Retour » goes back, and a leaf already reached can be pressed to change an answer (`src/commerce.js`, the block « The form, one step at a time »; styles at the end of `commerce.css`).
- « Continuer » checks the fields of its step only; a field that refuses says why and shakes its head once. Enter in a field continues (the keyboard's own key on a phone). Going forward, the first empty field takes the focus.
- A group the basket does not need is not a step: no delivery for a PDF, no birth date for a ready piece (three or four steps).
- On the last step: the amount to pay, then « Confirmer ma commande » the whole width where « Continuer » was. Sending still checks the whole form: a field that refuses in another step brings that step back.
- The fields, their names and what is sent to the shop function are unchanged. Without the script the whole form shows, as before.
- His principles, where they are: one group at a time (Hick, Miller); the main button always in the same place and large (Fitts, frequency of use); steps that change at once (Doherty); a phone number accepted however it is written, Enter to continue (Postel); the usual order of a checkout (Jakob); the step arrives from the side one is going to, the stem grows and its leaf swells (staging, slow in and out, secondary action), the button squashes under the finger, the refused field shakes (exaggerated feedback); all still with reduced motion.

### Files
`guidance.css` (appended), `scripts/draw-arrow-font.py`, `assets/brand/issolatej-arrow.woff2`, `src/build-guidance.mjs`, `src/shop-pages.mjs`, `src/shop-pages-ar.mjs`, `src/commerce.js`, `commerce.css`, `tabbar.css`, `src/tabbar.js`, `test/catalog.test.mjs` (three new tests).

### Checks
- 60/60 catalogue tests, backend 28/28, functions 50/50, syntax, lint.
- The QA script on 17 pages at five widths: no sideways scroll, no broken image, no script error.
- The bar: 30 scripted checks (phone, Arabic, computer, reduced motion): drawn in going down, whole going up, Menu and the tabs from the drawn-in bar, a tap 6 px above an icon.
- The checkout: 23 scripted checks with three baskets (a BaZi bracelet, « Le Cash », the book as a PDF), in Arabic, on a computer and at 320 px: the steps, the refusals, Enter, « Retour », the leaves, an order sent to the preview's shop function and confirmed.
- The earlier checks again: 28 phone checks, 31 motion checks, the header from 320 px and at every width from 701 px, « Voir la boutique » above the bar at 16 phone sizes, the product page's bar and its two buttons.

### Backups and undo
- `backups/before-arrows-bar-buy-2026-12-16/`.
- **The arrow:** delete the block « The site's arrow, as a character » at the end of `guidance.css` (the six buttons keep their round).
- **The bar:** delete the block « The bar draws itself in » at the end of `tabbar.css`; the script then sets a class that changes nothing.
- **The checkout:** delete `selectionForm.classList.add('is-guided');` in `src/commerce.js`, or the whole block: the form shows whole again.
- Or `git revert` each change's commit.

## Pushed and published (16 December 2026, 03:20)

Everything above marked « Preview, not on main » and the three changes of the section before this one went to `main` together (`3c75b76`, one commit per round), then live: Aymen, 03:16, « Click publish on my computer ». Publish was pressed in the Base44 editor, and issolatej.com serves it (its 100 page addresses answered). The four « Le Cash » photos are still the preview copies: the originals wait for Aymen's yes to be saved on his computer. To take one round back: `git revert` its commit, push, then Publish.

## Rayda's two words: she is what one sees in the leaf, and the bottle is not new (16 December 2026, afternoon)

Rayda, on Messenger, after seeing the site:
- « ثبت تو اوكي على شكل الورقة اما خليني أنا من غير ما تظهر الكرهبة », then « خلي الشكل و خلي تصويرتي فقط هي اللي ظاهرة من غير الكرهبة »: the leaf's shape is right; only she should show in it, without the car. Aymen: she doesn't mean to remove the car from the picture, but to put the focus on her: crop it so that she is the main thing in the photo.
- « القارورة موش حاجة جديدة عندي »: the bottle is not a new piece.

### 1. Her photo in the leaf: a closer crop
- The leaf keeps its shape and its place. Inside it her photo is shown about a quarter larger: her face and her joined hands fill the leaf, and the car parked outside no longer shows. In French and in Arabic (the leaf is mirrored, never her photo), on phones, tablets and computers.
- **Nothing is retouched.** The leaf holds `assets/brand/rayda-feuille.jpg`, a plain crop (622 by 864) of her own photo, as she sent it, made by `scripts/crop-portrait-for-leaf.py`. The crop ends at x 686 of her photo and the car begins at x 692, so no car is in the file at all. It is cut from her own photo rather than from `rayda.jpg` because there the car she asked for on 14 December reaches further left (x 622) and would still show at the leaf's widest point.
- Why this size and no closer: the leaf's widest point must stop before the car, its other side must stop before the man sitting behind her, her glasses must stay inside the leaf's narrow top, and her hands must stay above « Nouveautés ». That leaves 6.8 pixels of her photo to each hundredth of the frame's width (it was 8.55), from row 98 of her photo down.
- `flow.css`: the photo stands at the frame's left at that size, with a little of it waiting above and below for the slow drift while the page scrolls (`.h-portrait-plate img`, in the leaf's block). The file is also lighter than the whole portrait (110 KB instead of 172 KB), and it is the first screen's main image.
- **On phones, « Nouveautés » hangs from the frame's top** (`top:68.8%` in the 700 px block) instead of from its bottom: it begins just under her hands on every phone. On a tall phone it is where it was; on a short one (640 px and less), where the frame gets smaller while the card keeps its height, it no longer climbs over her hands.
- The other places keep `assets/brand/rayda.jpg`, her whole portrait: the small round under « Le mot de Rayda », « Qui est Rayda ? », and the pages À propos, Accompagnement and Vos mots.

### 2. The bottle is no longer a new piece
- `newArrivals` in `src/home-chapters.mjs` is now Le Cash and the book Tajalliyati 2027. So « Nouveautés » on her photo shows two photos and says « 2 nouvelles pièces » / « قطعتان جديدتان »; the shop's row starts with these two, marked « Nouveau »; the « Nouveautés » filter counts 2. The Bottle of Love keeps its place in the shop, its page and its price; it only loses the mark.
- The card's photos fan round their middle whatever their number (`--n` on `.h-new-thumbs`, `--mid` in `flow.css`): two photos lean 4° each way; three would lean as before.

### Files
`assets/brand/rayda-feuille.jpg` and `scripts/crop-portrait-for-leaf.py` (new), `src/guidance-pages.mjs`, `src/guidance-pages-ar.mjs`, `src/build-guidance.mjs`, `src/home-chapters.mjs`, `flow.css`, `test/catalog.test.mjs`.

### Checks
- 61/61 catalogue tests (one new, three brought in line), backend 28/28, functions 50/50, syntax, lint (112 photos).
- The crop at 16 screen sizes, from 320 × 568 to 1920 × 1080, in French and in Arabic (192 checks): the framing is the same everywhere; the photo covers the leaf all through the scroll's drift; « Nouveautés » begins under her hands; nothing reaches past the side. The same framing with reduced motion and without scripts.
- The earlier browser checks again: phone and header (28), motion (31), the bar (30), the checkout in steps (23), the header at narrow widths (16), « Voir la boutique » above the bar at 16 phone sizes, the 290 arrows, no sideways scroll, the product page on computers, and the QA pass on 17 pages at five widths (no problems). The header-fit sweep shows the same two notes at 701 px as the published version (a 2 px difference, no overflow).
- Looked at before and after on phones, a short phone, a tablet and computers, in both languages.

### Backups and undo
- `backups/before-leaf-crop-2026-12-16/` (the files as they were before this round).
- **The photo:** in the two page files, put `${picture}` with `width="1080" height="1080"` back in the first screen's `<img>` (in place of `${leafPicture}` and 622 by 864), and in `flow.css` put `.h-portrait-plate img{object-position:62% 30%}` back in place of the leaf block's framing rule, `transform:scale(1.07)` back in the reduced-motion block, and delete the phone rule `.h-new-card{top:68.8%;bottom:auto}`.
- **The bottle:** add `'bouteille-amour'` back at the end of `newArrivals`.
- Or `git revert` the commit.

## Rayda's texts (16 December 2026, evening)

Rayda's messages, sent by Aymen with her annotated captures. Her Arabic is on the site word for word; the French pages carry its translation.
- **First screen:** the line under the button is hers: « هذه منتجات طاقية مختلفة و كتب تمّ إعدادها بحب لتضيف لحياتكم القيمة التي تبحثون عنها ». Her capture cut the ends of two lines: « مختلفة » and « بحب » are read from what shows, **to confirm with her**.
- **Welcome:** « هنا تجدون متجرا ثريا متنوعا يوفر لكم منتجات طاقية … و قريبا تتوفر خدمات و إفادات جديدة ».
- **Courses:** no more « video » (she may offer audio lectures): the card says « قريبا: مجموعة من الدورات », and the Formations page, the offers and the contact line say courses only.
- **The stone keyring is « حامل مفاتيح بازي » / « Porte-clés BaZi »**, with her sentence as its description. Its two bullet points that were not hers are gone; it carries the three lines of the other BaZi pieces, which she approved.
- **« Tajalliyati 2027 » as a PDF: 50 TND**, sent by e-mail once the Wafa Cash payment is confirmed (`formatPrices` in `src/catalog.js`; the server's copy rebuilt with `scripts/build-functions.mjs`).
- Checks: 61/61, backend 28/28, functions 50/50, lint, syntax; phone captures in both languages; first screen at 16 phone sizes; QA on 11 pages; 28 phone checks.
- Backups: `backups/before-rayda-texts-2026-12-16/`. Undo: `git revert` the commit.

## The products one by one, and the student book without a PDF (16 December 2026, evening)

Rayda: « كتاب تألقك هو اختيارك ما عملناهش pdf … تو موش متوفر »; on a detail of the Love bracelet, « شمعناها؟ »; and again, only what she sent on the product pages.
- **« تألقك هو اختيارك »: printed only.** No PDF choice, no PDF words in its steps, details or the books' family line. Its three highlighted lines as she marked them: the second is « تمارين عملية لتفعيل القدرات المرتبطة بعملية التعلم », the third « متابعة تتواصل سنة كاملة » (read from her marks on the capture; to confirm).
- **Highlighted lines, all 25 pieces:** the lines we had written are gone from 21 pieces, which now carry her own line « لأخذ فكرة واضحة عن القطعة نرجو منك قراءة الوصف » (`readDescription`), like the Love bracelet and Le Cash. The three BaZi pieces (bracelet, necklace, keyring) carry the three lines she approved; the student book carries hers.
- **Details:** removed the lines that said nothing or promised a later answer (« … مذكور في الكتالوج », « تُناقش مع صانعة الإبداع », « تُؤكَّد لاحقًا », « المثال المَبيع… », the « not a guarantee » line). A piece left with no detail shows no « تفاصيل القطعة » (the necklace, the Love bracelet).
- **Still ours, to show her:** the short line under each piece's name where she sent no sentence of her own (`src/product-pitch.mjs`), and the factual details (sizes, materials).
- Checks: 61/61, backend 28/28, functions 50/50, lint; every product page at five widths; phone captures. Backups: `backups/before-products-pass-2026-12-16/`. Undo: `git revert` the commit.

## The menu no longer repeats the bar (16 December 2026, evening)

Aymen: the menu repeated what the bar already holds. On pages with the bar, the menu leaves out « Accueil », « Coaching » and « Toute la boutique »; it keeps the shop's eight families, Formations, Vos Mots, Contact, the language and the networks. Pages without the bar (a piece's page, the checkout, a booking) keep the whole menu. One rule at the end of `tabbar.css`; delete it to undo. Checks: 62/62 tests (one new), 28 phone checks, the menu opened in both languages.

## Nadia's words on the love bracelet, and the coaching session at 110 TND (17 December 2026)

Rayda, on a capture of the BaZi bracelet page: « حول سوارها للحب » and « هذه البراسلاي للحب موش بازي ». Aymen: « change the coaching price to 110 Dinar ».
- **Nadia Jabal's message:** her bracelet is the love one, so her excerpt (« هزيت البراسلي ولبستها والله رجعتلي الروح ») moved from the BaZi bracelet's page to the Bracelet Énergie Amour page (`productReviewParts` in `src/product-pitch.mjs`). Her line now reads « حول سوارها للحب » / « À propos de son bracelet pour l’amour » there, on Vos mots and on the home page. The BaZi bracelet page has no client quote for now.
- **Coaching:** the 1 h 30 session is 110 TND by default (`SESSION` in `src/coaching-core.js`, rebuilt into the 7 functions; the admin's note says 110 TND). No price had been saved in the admin, so the site and bookings take 110 once published; a price Rayda saves in the admin still replaces it. The love bracelet itself stays at 100 TND.
- Checks: 62/62, backend 28/28, functions 50/50; love and BaZi bracelet pages in both languages at phone and desktop widths, Vos mots and the coaching page on the local preview (port 4180). Undo: `git revert` the commit.

## Rayda's e-mails in the shop's style (17 December 2026)

Aymen, with a capture of an order e-mail in Gmail: « can u make the email more visually appealing ? ». Since that afternoon every message to Rayda goes by e-mail (the agent is switched off in the shop's settings).
- **The layout** (`base44/server/mail.js`, new), read from the message's own text: the brand on forest (« Issolatej », « LA BOUTIQUE DE RAYDA »), the kind of message on a sage label and what it is about in the serif; then, on paper in a leaf-shaped card, the pieces with their choice, quantity and price, the promo code, delivery and the total, the payment in a sage box, the details one under the other, what a visitor wrote in a cream block, and the note with a button to the right page of the admin (« Ouvrir les commandes », « Ouvrir le coaching », « Ouvrir le stock »). Tables and inline styles only, no image to load.
- **Safety:** what a visitor typed (between ⟦ ⟧) is only ever text: never a row, a total, a heading or a link. The one link is the button, taken from the site's own note.
- **Notes:** each e-mail note now ends with the admin's address on a line of its own (`_adapter.js`, `weeklyReport.js`, `agendaReminder.js`); a note stored before, with the address inside the sentence, still gives a button. The clients' coaching e-mails are unchanged.
- Checks: functions 51/51 (one new, on the layout), backend 28/28, catalog 62/62; every kind of message drawn at 390 and 720 px; an order on the local preview, with the e-mail as the shop function sent it. Undo: `git revert` the commit.

## A free-delivery code, RAIDA77 (17 December 2026)

Aymen: « a promo code for the first 50 people that write "Raida77", but put it as 51 people right now because I'm going to test it »; the discount: « free delivery (no 7 TND added to the total price but at the same time make sure that it's shown that the delivery has been removed when adding the promo code) ».
- **A new kind of code, « Livraison offerte »** (`type: 'delivery'`): `quoteOrder` (`src/shop-core.js`) removes the delivery fee and says what it took off (`deliveryOffered`); nothing comes off the pieces. With nothing to deliver (a PDF alone) the code is refused (`promo_no_delivery`) rather than spent. Each order counts one use, up to the code's limit.
- **Shown removed:** in the checkout the fee is struck out, then « Offerte » / « مجاني »; the code's row says « Livraison offerte (−7 TND) »; the message under the field says so too. The order keeps `deliveryOffered`; Rayda's e-mail and the admin's orders say « livraison offerte (−7 TND) ».
- **The admin:** Codes promo › Type « Livraison offerte » (no value to give). Entities: `PromoCode.type` takes `delivery`; `Order.deliveryOffered`.
- The code itself is made in the admin (or Base44's data) once this is live: RAIDA77, « Livraison offerte », 51 uses.
- Checks: functions 52/52 at the time (a new check: the quote, the order, the e-mail, the uses, the refusal without delivery), catalog, backend; the checkout on the local preview in French and Arabic. Undo: `git revert` the commit.

## The admin opens from its own link only (17 December 2026)

Aymen: « remove the link that "Réalisé par Ayman" redirects you to, which is the admin portal. The admin portal should be accessed only using a … special link that's given to Raida and me ».
- **The footer's credit** « Réalisé par Ayman » is plain text in both languages: no page of the site links to the admin any more (a new catalog check).
- **The admin's own link:** `https://issolatej.com/admin/login/#cle=<key>` (after « # », so the key never reaches a server log or a Referer; « ?cle= » is taken too). The key is kept in the browser (`src/admin-api.js`) and sent with every admin call; without one, the admin's pages send the visitor to the homepage (and show nothing meanwhile). The `admin` function checks it against the secret `ADMIN_LINK_KEY` (`sameKey`, `_adapter.js`): a wrong or missing key gets 403 `cle`, and the browser forgets it. Rayda's sign-in (role admin) is still required on every call.
- The admin's addresses in Rayda's messages carry the key (`adminLink`), so her e-mail buttons open the admin on any of her devices.
- **To do on Base44:** add the secret `ADMIN_LINK_KEY` (a long value of your choosing, letters and digits). Until it exists, the server checks no key (the pages still stay out of sight without one).
- Checks: functions 53/53 (a new check: no key, a wrong key, a longer key, the right key, the key without an admin login), catalog 63/63, backend 28/28; on the local preview, /admin/login/ goes to the homepage without the link and opens with it, and the key stays out of the address bar. Undo: `git revert` the commit.

## The bar stays on the coaching page (17 December 2026, night)

Aymen: « when I click on coaching page the bar disappears can u fix that ».
- **The bar at the bottom of phones and tablets** (Accueil, Boutique, Coaching, Menu) now shows on the coaching page too, with « Coaching » marked, in French and Arabic. It still steps aside on a product page (its own bar to buy), at the checkout and on the coaching payment page (`tabBarHidden` in `src/tab-bar.mjs`).
- **The booking's buttons** (« Choisir le jour », « Voir les heures libres », …) stop just above the bar while the step runs past the screen, and follow it when it shrinks; while a field is being typed in, the bar steps aside and they sit at the screen's foot as before. `src/tabbar.js` measures the bar's height into `--g-tabbar-room`; `coaching.css` places the buttons with it.
- **On arrival,** when only the top of the booking card shows, the buttons keep their own place (`.is-low`, `src/coaching.js`) instead of waiting half under the bar; after a short scroll they rise from behind it (still, with reduced motion).
- Checks: catalog 63/63 (the coaching pages now expect the bar), backend 28/28, functions 53/53; on the local preview at 390 × 844 in French and Arabic (arrival, scrolling in 12 px steps: never more than the planned 1 px under the bar, back to the top, the whole booking to the details step, typing), and at 820 × 1180. Undo: `git revert` the commit, or put `coaching` back in `tabBarHidden`.

## Wafa Cash: paid within 48 hours, then Rayda calls (17 December 2026, night)

Aymen: « in Wafa cash's payment method be specific that you have to pay within 48 hours before Rayda calls you to confirm the order ».
- **The option:** « Un transfert à Rayda depuis une agence Wafa Cash, dans les 48 heures. » / « تحويل إلى رايدا من إحدى وكالات وفا كاش، في أجل 48 ساعة. »
- **Its box** (once Wafa Cash is chosen): the amount, Rayda's name and city, « **dans les 48 heures** qui suivent votre commande », then « Rayda vous appelle ensuite pour la confirmer : gardez le reçu, elle vous le demande. » (Arabic: « في أجل 48 ساعة من طلبكم », « بعدها تتصل بكم رايدا لتأكيد الطلب: احتفظوا بالوصل، فهي تطلبه منكم. »)
- **A PDF alone** (paid by Wafa Cash only): « Le PDF se paie par Wafa Cash, dans les 48 heures qui suivent la commande. Rayda vous appelle ensuite pour la confirmer, puis vous l’envoie par e-mail. »
- **The confirmation** names the last moment, 48 hours after the order, in Tunis time and the site's own day and month names: « … dans les 48 heures, soit avant le dimanche 20 décembre à 07:03. Rayda vous appelle ensuite pour confirmer votre commande … » (`payByLabel` in `src/commerce.js`). « Rayda la confirme très vite » now shows only for an order paid on delivery.
- The call is promised only in these Wafa Cash texts: the order's steps elsewhere still promise none (Rayda's note of 14 December), and a catalog check keeps it so. Nothing cancels an unpaid order by itself after 48 hours: Rayda decides in the admin.
- Checks: catalog 63/63 (the two checkout checks rewritten for the rule), backend 28/28, functions 53/53; on the local preview at 390 × 844 in French and Arabic: the option and its box, an order paid by Wafa Cash and its confirmation, a PDF alone. Undo: `git revert` the commit.

## A book's PDF sent from the admin, in the shop's style (20 December 2026)

Aymen, for Rayda: « she wants to send a pdf version of tajaliyati to [the client] … make the sending email beautiful too and has the order details ».
- **Why a link, not an attachment:** Base44's e-mail takes attachments of 5 MB at most (10 MB in all), and the book is 12.5 MB. So the e-mail carries a button that downloads it. The file sits in the app's private storage; a link made for the order (a key of 128 random bits) is checked by the new public function `livre`, which answers with a fresh signed address of the file (Base44's signed addresses last an hour at most, so the link itself never expires). A cancelled order's link stops; 60 links a day per visitor's address.
- **Paramètres › Livres en PDF:** each piece sold as PDF (today « Tajalliyati 2027 »), its file (name, size, date) and « Choisir le PDF » / « Remplacer le PDF ». The file goes from Rayda's browser straight to Base44 (UploadPrivateFile, with her sign-in); the admin then notes where it is kept (`ShopSettings.pdfFiles`), never shown back.
- **Commandes:** an order with a PDF and an e-mail shows « PDF pas encore envoyé » or « PDF envoyé le … », how many times the client's link opened the book, and two buttons: « Voir l’e-mail » (the e-mail as the client will see it, with « Tester le lien du livre », which asks the server whether the link opens the file, without downloading it) and « Envoyer le PDF » (asked twice: « Envoyer à … ? Touchez encore »). Sending again sends the same link.
- **The client's e-mail** (`pdfMail` in `base44/server/mail.js`), in the language she ordered in: the brand on forest, « Votre livre en PDF », « Votre livre « Tajalliyati 2027 » est prêt », « Bonjour <first name>, », the download button with the file's size, a line on keeping the file, then her order (the book, PDF, quantity, price, total, the payment, the order number, « Cliente : name · phone », her e-mail), and the contact page. In Arabic: « كتابك «تجلياتي 2027» جاهز », « تحميل كتابي (PDF) », « 50 د.ت ». What the client typed is only text. A text version goes with it.
- New fields: `Order.pdfKey`, `pdfSentAt`, `pdfSentTo`, `pdfDownloads`, `pdfDownloadedAt`; `ShopSettings.pdfFiles`. The functions' catalog now carries each piece's Arabic name (`nameAr`, from `src/catalog-ar.mjs`).
- Checks: functions 56/56 (three new: the file saved only for a PDF piece and never shown back; the e-mail shown then sent, its link redirecting to the signed address and counting the download, wrong or cancelled links refused; Arabic, a typed name kept as text, no PDF, a failed e-mail), backend 28/28, catalog 63/63. On the local preview: the real 12.5 MB book uploaded in the settings, an order in French and one in Arabic, the e-mail shown, its link tested, sent, and the link opening the 12 500 938-byte file; the e-mail drawn at 390 and 720 px in both languages. Undo: `git revert` the commit (the files kept in Base44's storage stay until removed there).
