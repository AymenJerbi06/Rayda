# The first screen: the site opens with the leaf, Rayda's words and photo together, what the site offers, a living leaf, a calmer first view, the first screen as one plant, on phones a first screen that fills the screen, and the first screen checked against the design skills — 8 and 9 December 2026

The user's request, in short:

1. When the website first loads, the leaf animation that plays between pages doesn't appear. It should, on phones and computers.
2. The text and the components of the first section should be a little smaller.
3. The green leaf in the first section should be interactive and keep moving, so a visitor reading about Rayda is entertained and feels the site is real and alive.
4. Then, the same evening: on every device, phones included, the first view should show the text and Rayda's photo together, both readable, without scrolling. The text a little smaller again. And clickable icons showing what the site offers (the shop, coaching and so on).
5. Then (9 December): opening the site felt crowded and overwhelming, on computers and phones. Fewer things and fewer words.
6. Then (9 December, later): make the first section beautiful, so a visitor sees at once what Rayda does. A first answer (a line about her, three picture doors, her welcome moved below) was not what the user meant and was set aside. What they meant: keep the site simple and clean, no generated photos, and use Higgsfield to make interactive things and variations of the leaf, always in the same style, so the leaf, her photo, the words and the icons are connected, keeping the interactivity and the moving leaf. And restyle the header to match.
7. Then (9 December, night): on phones, the green first section should take the whole screen, as it does on computers.
8. Then: on phones its parts looked gathered in one place, with empty space at the top and the bottom. They should be laid out over the whole screen.
9. Then (9 December, night): apply what was learned from the new design skills (Impeccable, Emil Kowalski's skills and "No AI design slop") to the first section. Don't push.

Sections 1 to 2c went live on 9 December (commit `43fca69`). Section 2d is the phone change that followed, and 2e the design-skills pass; neither is pushed yet.

## 1. The site opens with the leaf

- **What:** the same forest curtain and leaf as between two pages, there from the first frame. The stem draws itself, the leaves open, then they let go and the curtain lifts. About 1.4 s in all.
- **When:** arriving from outside the site (Instagram, a search, a shared link, a typed address, a bookmark) or reloading, on any page of the site.
- **Not when:**
  - a click inside the site (the curtain between pages plays instead, as before)
  - back and forward
  - a page of the site opened in a new tab
  - visitors who prefer reduced motion
- **In a hurry:** a tap, a click, a key or the mouse wheel plays the rest three times faster. While it plays, the curtain takes the clicks, so nothing underneath is pressed by accident.
- **Files:**
  - `src/leaf-art.mjs`: the small script at the top of every page decides between the opening, the curtain between pages and nothing.
  - `leaf.css`: "Opening the site".
  - `src/leaf.js`: hurrying, and tidying up afterwards.

## 2. The first screen: Rayda's words and her photo together, on every screen

All of it is in `home.css` (homepage only, French and Arabic), plus the row of icons (`heroOffers` in `src/home-chapters.mjs`). Same typefaces, colours and drawing.

- **Phones:** her photo moved up into a small arch beside the title (it came after the whole text before, out of sight). The title and her first lines sit beside it, then the rest of her text, the two buttons and the icons.
  - The arch is a third of the screen's width (about 140 × 177 px on a 390 px phone), with the cream rim of the computer version. The crop shows her face and hands; the photo itself is untouched.
  - On the left in Arabic, on the right in French, like on computers.
  - A float of the photo's size at the start of the text keeps the words beside it (`.g-hero-text::before`); the photo is placed over that space.
- **Computers and tablets:** the two columns stay.
- **What the site offers:** under the two buttons, four links, each with a line drawing in the site's icon style: Boutique (a bag), Coaching (the coaching calendar), Formations (the play button, with a small "Bientôt" tag), Avis (a speech bubble with a heart). In Arabic: المتجر, الكوتشينغ, الدورات (قريبًا), الآراء. They open `/collections/all/`, `/coaching/`, `/formations/` and `/vos-mots/` (`/ar/boutique/`… in Arabic). The circle fills light green under the pointer or a finger.
- **Smaller text:**

| | First version | Now |
|---|---|---|
| Title, computer | 68–96 px | 50–72 px, also limited by the screen's height |
| Welcome text, computer | 19 px, 580 px wide | 15.5 px, 560 px wide (Arabic 17 px) |
| Buttons, computer | 46 px high, 13 px letters | 40 px high, 11.5 px letters (Arabic 12.5 px) |
| Title, tablet | 64 px | 50 px |
| Welcome text, tablet | 16 px | 15 px (Arabic 16 px) |
| Title, phone | 53–70 px | 28–35 px, beside the photo (27 px at 340 px wide and below) |
| Welcome text, phone | 17 px | 13 px (Arabic 14.5 px) |
| Buttons, phone | 46 px high | 44 px high, the size of a fingertip |

- **What fits in the first view** (measured with the site's real fonts):
  - Computers and tablets, French and Arabic: the title, the text, the buttons, the icons and her photo, from 1024 × 768 to 1920 × 1080, and 768 × 1024.
  - Phones, French: photo, title and text always; on a 390 × 664 screen (an iPhone with Safari's bars) the buttons and the icons too, and on 412 × 732. On a 360 × 640 screen the icons' names start 13 px below the edge.
  - Phones, Arabic (a shorter text): everything on 390 × 664, 360 × 640 and 412 × 732.
  - On the smallest iPhone (375 × 548 with Safari's bars) the photo, the title and most of the text show; the rest is one short scroll away.
  - From 310 to 700 px wide, each half of the title keeps its two lines and never touches the photo.

## 2b. A calmer first view (9 December)

Two steps the same night. First the welcome was cut to one sentence and the hero filled the phone's screen; the user found the phone version awkward and wanted more words on computers, without smaller text and without the crowded feeling. What stays:

- **Rayda's welcome in three parts, every word kept** (`src/home.js` sets them at load; the page and its locked markup still hold the one paragraph):
  - the greeting, larger: "Bienvenue dans l’espace dédié à votre évolution." (21 px on computers, 17.5 px on phones);
  - the middle, quieter ("Plus qu’une simple boutique…", 16.5 px on computers);
  - her closing lines in light green: "Osez le changement… Renouvelez votre énergie." and "Votre voyage vers la meilleure version de vous-même commence ici." (17 px on computers, 15.5 px on phones).
  - Arabic has no separate greeting: the middle runs to "…في نسخة أفضل…", and the closing starts at "خُذ بالأسباب…" (18 and 19.5 px on computers, 16.5 and 17.5 px on phones).
  - Computers and tablets show all of it. Phones show the greeting and the closing (Arabic: two lines of the middle, then the closing), with "Lire tout le mot de Rayda" / "اقرأوا كلمة رايدا كاملة" to open the middle in place.
  - Without JavaScript the paragraph shows whole, as before.
- **The two buttons** "Faire le premier pas" and "Découvrir l’approche" are no longer shown in the hero: the icons lead the way now, and Contact and Accompagnement stay in the menu and the header. They are still in the page's code (the hero's markup is locked), hidden by `home.css`.
- **The bar of chapters** ("Sur cette page" with its five chips) no longer sits under the first screen. It slides in at the top once the first screen has scrolled away, and leaves when the visitor comes back up. Its chips work as before, and `/#chemins` still opens the paths. Without JavaScript it stays where it was.
- **Computers:** the hero fills the screen (between 600 and 900 px tall) with the words in the middle of their column. On short laptop screens (820 px tall or less) the title and the spaces are a little smaller, the text is not.
- **Phones:** her photo meets the edge of the screen, as on computers, beside the title (about 164 × 203 px on a 390 px phone); the text follows at a readable size, then "Lire tout le mot de Rayda" and the icons. No forced height and no empty gap.
- **What is in view without scrolling:** on phones (390 × 664, 360 × 640, 412 × 732) the photo, the title, the greeting, the closing, the link and the icons, in French and Arabic; on a 375 × 548 iPhone SE the icons end 7 px below. On computers, French and Arabic, everything from 1366 × 768 up and on tablets; on a 1280 × 720 window the French icons start 35 px below the edge (the whole text and the photo are in view).
- **Checked:** in French and Arabic, on a computer and an iPhone-size phone: the parts, the middle shown or one tap away, every word still there before and after opening it, the icons under the text inside the hero, the bar hidden then shown, a chip still lands its chapter under the bar, `/#chemins`, no script errors; without JavaScript one whole paragraph and the bar in the page. No sideways scroll at 12 widths; the title's lines intact from 310 to 700 px.

## 2c. The first screen as one plant (9 December, later)

- **The icons are leaves now,** in the style of the site's leaf (filled, the same greens), in their round frames:
  - Boutique: a little shopping bag with a sprout growing out of it.
  - Coaching: two leaves on one stem, turned towards each other.
  - Formations: a leaf with a play button cut out of it (still marked "Bientôt").
  - Avis: a leaf shaped like a speech bubble, with a heart cut out of it.
  - The bag, the speech bubble and the sprig below were drawn on Higgsfield (GPT Image 2.6, as SVG, about 1.25 credits each). Higgsfield's daily limit stopped the Coaching and Formations drawings, so those two are drawn from the same leaves (the bag's leaf, the bubble's leaf).
  - Under the pointer an icon's leaves move: the sprout's leaves open, the two Coaching leaves lean in towards each other, the Formations and Avis leaves tilt. The links and their pages are the same.
- **A sprig on her photo:** a leafy sprig follows the rounded corner of her photo's frame, a few leaves in front of the photo, the foot of its stem fading as if it grew from behind. Light green, flat like the site's leaf. On phones it is smaller, on the corner of the small arch. In Arabic it is mirrored, on the other corner. Her photo itself is untouched.
- **One wind:** the living leaf behind the words, the sprig and the icons move together. When the living leaf takes a gust (every few seconds, or when the pointer brushes it, a finger taps it, or an icon is hovered), the sprig rustles a moment later, then the icons one after another. The sprig also sways softly all the time, and faster while the pointer is over her photo. With reduced motion, nothing moves.
- **Her welcome, simpler:** on every screen it shows her greeting and her closing lines; the middle is one tap away ("Lire tout le mot de Rayda"). In Arabic the first two lines of the text show, then the closing.
- **The header, in the same style, on every page:** round controls, like the icons, and the site's leaf under the page you are on (it grows under the pointer) in place of the thin line.
- **Arabic title:** the light-green half's line now stands on the right, beside its words (it was at the far left of the column).
- **Files:** `src/home-chapters.mjs` (the drawings, `heroOffers`, `heroSprig`), the two home templates (`${heroSprig}` after her photo), `home.css` (block "The first screen's leaves (9 December 2026)"), `src/home.js` (the wind), `src/leaf.js` (it announces its gusts), `header.css` (block "The header, in the style of the homepage's first screen").
- **Set aside:** the first answer that evening (a line about Rayda, three picture doors, her welcome as a letter below). Its files are in `backups/recompose-first-try-2026-12-09/`.

## 2d. Phones: the green first screen fills the screen, its parts laid out over all of it (9 December, night)

- On phones the green first section now reaches the bottom of the screen, under the header, as on computers. Before, it ended partway down and the cream "La boutique" section showed under it.
- Its parts are laid out over the whole screen: at the top, the title beside her photo (the title centred on the photo's height, the sprig on its corner); in the middle, her words with "Lire tout le mot de Rayda"; at the bottom, the four icons. The room left over is shared evenly between them, so no band stays empty at the top or the bottom. A first version, never pushed, kept the parts together a little above the middle; the user found it left empty space at the top and the bottom.
- On taller phones her photo is taller (up to 1.75 times its width), her words are a little larger, and the icons grow (52 px from 700 px tall, 58 px from 800 px). The title grows a little where its column has room; in Arabic, whose words are short, a step more.
- The parts fit the height the browser shows with its bars out. The green goes on under the bars, so they never cover the icons, and nothing jumps when they slide away during a scroll.
- Short phones (600 px tall or less, like an iPhone SE with Safari's bars) keep their compact first screen, which already fills them.
- When "Lire tout le mot de Rayda" opens, the first screen grows to hold all her words.
- Computers, tablets and phones held sideways are unchanged.
- **Files:** `home.css` (block "Phones: the first screen fills the screen, as on computers (9 December 2026)", at the end) and `src/home.js` (`placeHero`, which tells home.css where the first screen starts, under the header).

## 2e. The first screen, checked against the design skills (9 December, night)

The same look, the same words, the same typefaces and colours. Each change answers one of the skills' checks.

- **It is there from the first frame.** Before, the first screen showed for an instant, vanished when the scripts arrived, and came back over about two seconds: the title, then the rest 0.6 s later, while "Lire tout le mot de Rayda" floated alone. Coming from another page, the curtain lifted onto a nearly empty screen. Now it is complete as soon as it shows and stays still; the leaf curtain remains the opening on a first visit and between pages. (Impeccable: one authored moment, content visible from the start. Emil: never make people wait for an entrance.)
- **Her welcome takes its three parts before anything shows.** A small script right after the first screen in the page sets the greeting, the middle and the closing (`heroWelcomeScript`, `src/home-chapters.mjs`; it used to be `src/home.js`, which runs a moment after the page shows). On a slow phone the welcome no longer changes shape on screen. Every word is kept, and without scripts the paragraph shows as it is. (Emil: fix layout shift at its cause.)
- **Hover effects need a mouse.** The icons lighting up and their leaves turning, the link turning light green, the sprig swaying faster over her photo: on phones a tap used to leave them on until the next tap elsewhere. The keyboard still gets them, and a tap shows a press instead: the icon dips a little (to 95 %, it was 92 %), "Lire tout" turns light green. (Emil: hover only with a mouse, press feedback on touch.)
- **"Lire tout le mot de Rayda":** it answers a tap 44 px tall (the size a finger needs) without moving anything, and on computers only its words are clickable: before, the whole width of the column was, which its keyboard focus ring showed. The ring now clears its arrow.
- **Opening her words:** the rest of her words ease in (0.28 s) instead of appearing at once; reached with the keyboard, they get the site's light-green focus ring instead of the browser's dark one.
- **No last word alone on a line** in her welcome ("Renouvelez votre / énergie." becomes "Renouvelez / votre énergie.", "… et élever vos vibrations au / quotidien." becomes "… vibrations / au quotidien."). (Impeccable: careful line breaks.)
- **"Bientôt"** a size larger (10 px, it was 8.5 px, too small to read), in small letters. On phones under 375 px wide (many Android phones are 360 px) it ran into the "Avis" icon; there it now sits on its own icon. Arabic unchanged.
- **The sprig rests** while the first screen is out of sight or the tab is hidden, as the living leaf already did. (Impeccable: no loop running where nobody sees it.)
- **The bar of chapters** watches the first screen itself (the small script now sits between them in the page); it still slides in only once the first screen has scrolled away.
- **Already in place, checked:** text selected in light green, no grey flash on tap, no double-tap delay, contrast between 7.3 and 12.2 to 1 for every text of the first screen.
- **Files:** `home.css` (the hover rules of the first screen, and the block "The first screen, checked against the design skills" at the end), `src/home-chapters.mjs` (`setWelcome`, `heroWelcomeScript`), `src/guidance-pages.mjs` and `src/guidance-pages-ar.mjs` (`${heroWelcomeScript}` right after the first screen), `src/home.js` (the welcome moved out, the sprig's rest, the bar watching the first screen), test 45.

## 3. The leaf, alive

- **It grows:** as the opening curtain (or the curtain between pages) lifts, the stem draws itself and the leaves open one by one.
- **It keeps moving:** a light breeze sways the branch, each leaf at its own rhythm. Every 5 to 10 seconds a gust climbs the stem, bottom leaf first, and the leaves shiver, then settle.
- **It answers the visitor:**
  - On a computer, the pointer brushes the leaves it passes; they bend away and spring back. The branch leans towards the pointer, like a plant towards the light. A quick stroke across a leaf takes it with the wind. Hovering the icons stirs it too, and its gusts reach the sprig and the icons (2c).
  - On a phone, a tap sends a gust from that point, and a leaf under the finger flies off while a new one opens in its place (about a second later). Scrolling makes the leaves trail behind.
  - For whoever stays a while, the wind now and then takes a leaf by itself (about once every 25 to 40 seconds), and a new one grows.
- **It brightens a little while stirred:** from 7 % to about 12 % opacity, then it fades back. At rest it is 7 % (it was 5.5 %), still the faint leaf of the house style.
- **The same drawing:** it is the locked `leaf`, every shape unchanged. Only its parts turn: the branch around the foot of the stem, each leaf around the point where it meets the stem.
- **Where:** beside the title on computers; on phones, under her photo, behind the text and beside the buttons.
- **Quiet when not seen:** it rests while the first screen is out of sight or the tab is hidden. With reduced motion, the drawing stays still, as before.
- **Files:** `src/leaf.js` (`liveLeaf`) and `leaf.css` ("The homepage's leaf, alive").

## Checks

- 45 tests. Test 45 (2e) checks that the first screen is not hidden and faded in, that her welcome is shaped by the script right after the first screen in both languages, that no hover rule of the first screen works without a mouse (a test that fails if one is added), the gentler press, the 44 px link, the focus ring, the line breaks, "Bientôt", the sprig's rest and the bar watching the first screen. Test 44 (2d) checks the phone rules: the first screen at least as tall as the screen under the header; on phones taller than 600 px the title beside her photo at the top, her words in the middle, the icons at the bottom, the room shared evenly, the parts fitting the height shown with the browser's bars out; phones only, sizes only. The 8 December test now also checks the four leaf icons (filled, with their moving parts, the same links in both languages, "Bientôt"), the sprig, the wind (the living leaf announces its gusts, `src/home.js` listens), the first-screen rules and the header's leaf, with only the site's typefaces. The hero test still checks every original element of the hero, her photo included; it allows exactly the row of icons and the sprig after her photo. Lint, syntax and preview checks pass (52 pages, 143 images).
- In a browser, with the site's real fonts:
  - 13 checks of the leaves: the welcome's link on computers and phones, the four leaf icons, the sprig, the round header controls and the leaf under the current page, French and Arabic; reduced motion keeps everything still; no script errors.
  - The wind: a gust of the living leaf makes the sprig rustle 0.26 s later and the icons 0.52 s later; hovering an icon sends a gust.
  - 20 opening and leaf checks: the opening on a first visit, a reload and from Instagram; none for back, a new tab or reduced motion; a click hurries it; the leaf moves, rests off screen, answers the pointer, a click and a tap.
  - The sprig never touches the words or the header, French and Arabic, every 20 px from 300 to 700 px and at six computer sizes.
  - What is in view: the title, her words, the icons and her photo at 11 sizes from 360 × 640 to 1920 × 1080, French and Arabic, and on an iPhone SE (375 × 548).
  - All 98 pages, French and Arabic, at 320, 360, 390 and 1440 px: no sideways scroll, the header on one line.
  - Phones (2d): at 15 sizes from 320 × 568 to 430 × 932, French and Arabic, the green reaches the bottom of the screen, the parts run from just under the header to just above the bottom with even gaps between them, and the title keeps its lines. From 605 to 640 px tall the icons' names stay in view. "Lire tout" opens the rest. Short phones keep their sizes. Where the first screen starts is read the same from the first frame, on a first visit and coming from another page, on four phones. Computers, tablets and phones held sideways look pixel for pixel as on the live site.
  - The design-skills pass (2e), French and Arabic, phone and computer: frame by frame, the first screen is complete from the first frame and stays (before: shown, gone, then back over about two seconds), also coming from another page through the curtain. On a slow phone (Slow 4G, processor four times slower) her welcome takes its shape before the first frame and nothing moves after it. Every word of her welcome is kept. "Lire tout" opens the rest and steps aside; with the keyboard the light-green ring. The sprig's breeze pauses off screen. "Bientôt" clears the next icon at 13 widths from 300 to 1920 px. The bar of chapters is hidden at the top, slides in past the first screen and hides again going back up. Still images at 12 sizes: Arabic pixel for pixel as before; in French only "Bientôt" and the welcome's line breaks changed.
- Recordings: `rayda-leaves-desktop.mp4` and `rayda-leaves-phone.mp4`.

## Undo

- The files this round replaced are in `backups/before-hero-leaf-2026-12-08/`: `leaf.css`, `home.css`, `src/leaf.js`, `src/leaf-art.mjs`, `src/home-chapters.mjs`, `src/guidance-pages.mjs`, `src/guidance-pages-ar.mjs` and `test/catalog.test.mjs`. Copy them back, delete this note and rebuild.
- Only the opening: in `src/leaf-art.mjs`, put back the earlier `leafArriveScript` from the backup, and rebuild.
- Only the first-screen layout and sizes: delete the block "The first screen: Rayda's words and her photo together" at the end of `home.css`.
- Only the icons: remove `${heroOffers('fr')}` and `${heroOffers('ar')}` from the two templates (and the line about them in the hero test).
- Only the calmer first view (9 December): delete the block "A calmer first screen (9 December 2026)" (and the "Laptops with a short screen" rules) in `home.css`, the welcome's three parts (since 2e, `${heroWelcomeScript}` in the two templates and `setWelcome` in `src/home-chapters.mjs`; before, the part "Rayda's welcome, in three parts" of `src/home.js`), and in `src/home.js` the line `guide.classList.add('is-ready');`. The files as they were before it are in `backups/before-calmer-2026-12-09/`.
- Only the phones' full screen (2d): delete the block "Phones: the first screen fills the screen, as on computers (9 December 2026)" at the end of `home.css`, `placeHero` and its three lines in `src/home.js`, and test 44.
- Only the design-skills pass (2e): copy back the seven files in `backups/before-skills-polish-2026-12-09/` (`home.css`, `src/home.js`, `src/home-chapters.mjs`, the two templates, `test/catalog.test.mjs` and this note) and rebuild.
- Only the leaves (2c): delete the block "The first screen's leaves (9 December 2026)" and the two rules after it in `home.css`, the header block at the end of `header.css`, `${heroSprig}` in the two home templates, the wind in `src/home.js` and the `lf:gust` line in `src/leaf.js`, and put back `offerDrawings` and `heroOffers` from `backups/before-recompose-2026-12-09/src/home-chapters.mjs`.
