# Rayda's session in video, bought by Wafa Cash and opened with a password (30 December 2026)

Aymen: « she has created a video for the people that paid for the video, and these people will be sent kind of like codes or like password … You can either watch it there on the website, or download the video ». Then: « the course will have like the overview of the course … And then an option to either buy or you have the access with the password … if you have the password, you enter the password and you have the access to the course, and redirect to another page … see the course, download it or view it ».

**It is a « séance », « جلسة », not a course** (Aymen, the same day: « it's not a course, it's just Jalsa »). « Formations » / « الدورات » became « Séance vidéo » / « جلسة بالفيديو » in the menus and the homepage's set of four; the page, its steps, the ones to come (« Les prochaines séances ») and Rayda's admin (« Séances vidéo ») follow. The address stays `/formations/`, so that links already sent keep working. A check keeps the old words off these pages.

**Rayda's own text only** (1 January 2027: « هذا نحيه تو », then her four lines, then « ما تكتب حتى شيء بخلاف هذا », write nothing but this). On the session's presentation, after « available » and its title, the site says her text word for word, translated on the French page, and nothing else. Gone: the sentence under the page's title, « 35 minutes avec Rayda, en arabe tunisien », the description, the three points, and the note under the picture (not during pregnancy; three times only). The homepage's card says the last of her four lines. Still there, on the session's own page, once it is bought: « Avant de commencer », with those two rules. A check compares her text letter by letter. The sentence that Google and WhatsApp show did not change: it stays neutral for Meta (`src/page-descriptions.mjs`).

**The password is never written here, in the code or in a commit:** this repository is public. It is typed in the admin.

## What a visitor sees
- **Séance vidéo** (`/formations/`, `/ar/formations/`): the session « Charger vos objectifs » / « جلسة شحن الأهداف » takes the place of the old mock player: its picture, Rayda's text, its price. Then two choices, both folded:
  - **Acheter la séance:** first name, phone twice, « Je paie par Wafa Cash ». The confirmation says how much, to whom, by when (48 hours), and stays on the page until then.
  - **J’ai le mot de passe:** the right one leads to the session's own page.
- **The session's page** (`/formations/charger-vos-objectifs/`, `/ar/…`): asks for the password if it doesn't have it, then the video, « Télécharger » (415 Mo) and what to know before starting. Search engines are told to leave it out, and Meta's Pixel is not on it.
- The password is typed once per browser. Capitals, spaces, dashes and accents don't count, Arabic digits are digits, and « y » reads as « i ».
- **On sale as soon as the site shows it** (Aymen, once the page was live: « change the status of the course to be available instead of disponible très bientôt »). Before the admin has the video and its password, it can already be bought, and a password answers « La vidéo n’est pas encore en ligne ». Rayda is told what is still to add: in the order's message, in Séances vidéo and in Commandes.
- **The homepage** shows it too: its picture, « Disponible », its title and « Voir la séance » in the card beside the coaching (it said « Bientôt »), and « Séance vidéo · Disponible maintenant » in the set of four.

The Arabic text is Rayda's. The French title and the translation of her lines are ours: **Rayda has to read them** (`src/sessions.mjs`).

## What Rayda does
1. **Admin › Séances vidéo › « Séance en vidéo »:** the price (empty: « à confirmer »), the password, « Choisir la vidéo », Enregistrer. The page stays open while the video goes up; if it stops, choosing the same file again goes on where it was. At the end the admin reads passages of the video through the site and compares them with the file.
2. **Commandes:** a sale arrives there and in her usual message. Once the money is received, « Confirmée » shows « Envoyer sur WhatsApp ↗ », a message to that client with the page and the password, ready to send.
3. A new password closes the session to those who had the old one (within ten minutes for a page already open).

## How it works
- **Base44 takes videos of 100 MB at most** and this one weighs 415: the admin cuts it into 18 slices of 24 MB, in the app's private storage (`src/admin-sessions.js`; about one of Base44's integration credits per slice, once). Nothing of it is in this repository, nor at a public address.
- **The table `VideoSession`** (admin only): price, password, the slices, `rev`, which changes with the password or the video.
- **The function `seance`** (`base44/functions-src/seance.js`, `base44/server/seance.js`): the right password gives a pass, signed, good for twelve hours; the page asks for the next one by itself. Sixty wrong passwords a day per visitor's address.
- **The site's worker** (`base44/site-worker/index.js`, written by `scripts/build-functions.mjs` from `base44/functions-src/_worker.js` and `base44/server/stream.js`) answers `/seance/<session>?k=<pass>` with the slices joined as one file, whichever passage is asked for: a player can jump to any minute, a download can resume. If the worker can't be reached, the function sends the film itself.
  - `assets_navigation_has_no_effect` in `wrangler.json`: a download is a page change for the browser, and Cloudflare would otherwise answer it with the 404 page.
  - No « .mp4 » in the address: the network in front of the site asks for such files whole.
- **Selling it:** the session is a product known to the server only (`sessionProducts`), format « Vidéo », one per order, Wafa Cash only, no address and no e-mail. The price always comes from the table.
- **Meta's Pixel:** `ViewContent` when « Acheter » opens, `Purchase` with the total and the order's number, as for the pieces. The page now has a form for personal details, so the Pixel runs there in an empty frame, as on the checkout.
- **Confidentialité** now says that the browser keeps the session's password.

## After publishing
- `https://issolatej.com/seance/ok` answers « seance »: the new worker is there. With the header `Range: bytes=0-1` it answers « se » with the code 206: passages get through.
- A new session later: its words in `src/sessions.mjs`, its picture in `assets/seances/`, then its price, password and video in the admin.

## Checked
- Catalog 68/68, functions 65/65, backend 28/28, syntax, catalogue; every page answers.
- The real video on the local preview and in Cloudflare's own runtime: 36 passages compared byte for byte, the whole download identical to the file (SHA-256), jumps in under half a second.
- In Chrome, Safari's engine and Firefox: opens, plays, jumps. With the connection cut, the pass over, the password changed, the worker missing, inside Facebook's app.
- The purchase in French and Arabic, on a phone and a computer, with and without a price, and with nothing in the admin yet; the order in the admin, then the message ready to send. Twelve widths from 320 to 2560 px in both languages: nothing cut, no sideways scroll.
- Not checked: Base44's own storage and network, which only the published site shows.

Undo: `git revert` the commit, then Publish. The slices stay in Base44's storage until removed there.
