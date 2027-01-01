import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const context = { window: {} };
vm.runInNewContext(await readFile(path.join(root, "src/catalog.js"), "utf8"), context);
const catalog = context.window.STORE_CATALOG;
const configContext = { window: {} };
vm.runInNewContext(await readFile(path.join(root, "src/site-config.js"), "utf8"), configContext);
test("catalog has twenty-five unique products in eleven browseable collections", () => {
  // Rayda's « الكاش » bill (14 December) made 26; the Arbre de Vie keyring then left the shop, as she no longer has it
  // ("هذه ماعاش عندي مالشجرة", 17 September).
  assert.equal(catalog.products.length, 25);
  assert.equal(new Set(catalog.products.map((x) => x.slug)).size, 25);
  assert.equal(catalog.collections.length, 11);
  for (const collection of catalog.collections) {
    for (const id of collection.productIds) assert.ok(catalog.products.some((x) => x.id === id));
  }
});
test("prices remain evidence-based and unquoted products request confirmation", () => {
  const bracelet = catalog.products.find((x) => x.id === "bracelet-bazi");
  const necklace = catalog.products.find((x) => x.id === "collier-bazi");
  const wallet = catalog.products.find((x) => x.id === "portefeuille-hafidha");
  // 14 December: "ثمن براسلاي البازي خليه 180 للكل" (180 TND for every BaZi bracelet) and "ثمن حامل المفاتيح بالاحجار
  // 200" (the stone keyring); her bill « الكاش » is 20 TND ("الثمن 20د").
  assert.deepEqual(JSON.parse(JSON.stringify(bracelet.price)), { min: 180, max: 180, currency: "TND", confirmationRequired: false });
  assert.equal(necklace.price.min, 320);
  // Rayda set the wallet at 120 TND (her notes of 13 November).
  assert.equal(wallet.price.min, 120);
  assert.equal(catalog.products.find((x) => x.id === "porte-cles-pierre").price.min, 200);
  assert.equal(catalog.products.find((x) => x.id === "billet-cash").price.min, 20);
  assert.ok(!catalog.products.some((x) => x.id === "porte-cles-arbre-vie"));
  // Every piece left has its price; a piece without one would still show « Tarif à confirmer ».
  assert.ok(catalog.products.every((x) => x.price && x.price.min > 0));
  const card = catalog.products.find((x) => x.id === "carte-million-dollar");
  assert.equal(card.variantPrices["Petite · 16 × 5,5 cm"], 45);
  assert.equal(card.variantPrices["Grande · 19 × 6 cm"], 50);
});
test("every product photo is a local imported asset", async () => {
  for (const product of catalog.products) for (const image of product.images) {
    await access(path.join(root, image.src.replace(/^\//, "")));
  }
});
test("the active storefront uses Issolatej and the organized catalog", () => {
  assert.equal(configContext.window.STORE_CONFIG.previewStage, false);
  assert.equal(configContext.window.STORE_CONFIG.brand.name, "Issolatej");
  // 23 lifestyle scenes (one leading each of 23 products) and 89 ChatGPT photos made from Rayda's photos, for 23
  // products. Since 21 November no gallery shows her photos as she sent them (the user's request): they stay in the
  // folder as references. The BaZi necklace has no scene; the glass bottle and the Fleur
  // de Vie car pendant have only their scene. The book Tajalliyati 2027 (3 December) brought a scene and four photos.
  // 14 December: the four photos of the Love bracelet's heart model left with that model, and Rayda's « الكاش » bill came
  // with her own two photos. They are the one exception to « scenes only »: an image tool cannot redraw a banknote's
  // printing letter for letter. The Arbre de Vie keyring (no scene, two ChatGPT photos) left the shop the same day.
  // 16 December: four ChatGPT photos of the bill lead its gallery (the user's request). Its red 808, its red $ and its
  // serial number were read against her photo on each; her two photos stay after them for the banknote's small print.
  assert.equal(catalog.products.reduce((count, product) => count + product.images.length, 0), 112);
  for (const product of catalog.products) for (const image of product.images) assert.match(image.src, product.id === 'billet-cash' ? /\/billet-cash-(0[12]|ai-[a-z-]+)\.jpg$/ : /-ugc\.jpg$|-ai-[a-z-]+\.jpg$/, image.src);
  assert.deepEqual(Array.from(catalog.products.find((x) => x.id === 'billet-cash').images, (image) => image.src.split('/').pop()), ['billet-cash-ai-wallet.jpg', 'billet-cash-ai-fingers.jpg', 'billet-cash-ai-flatlay.jpg', 'billet-cash-ai-notebook.jpg', 'billet-cash-01.jpg', 'billet-cash-02.jpg']);
});
test("the build respects the selected presentation mode and excludes review screenshots", async () => {
  const dist = path.join(root, "dist");
  if (configContext.window.STORE_CONFIG.siteMode === 'guidance') {
    const home = await readFile(path.join(dist, 'index.html'), 'utf8');
    assert.match(home, /Issolatej/);
    assert.match(home, /Rayda/);
    // Since 15 December 2026 (evening) the homepage's shop shows the pieces themselves, in a row (no longer the grid
    // of the eight families). g-about-copy is legitimately used by the homepage's Rayda bio section, added deliberately.
    assert.match(home, /data-rail-track/);
    assert.doesNotMatch(home, /data-featured|s-product-grid|s-process/);
    assert.match(home, /data-open-selection/);
    await access(path.join(dist, 'src/catalog.js'));
    await access(path.join(dist, 'products'));
    for (const route of ['a-propos', 'accompagnement', 'contact', 'vos-mots']) {
      await access(path.join(dist, route, 'index.html'));
    }
  } else {
    const builtConfig = await readFile(path.join(dist, "src/site-config.js"), "utf8");
    assert.match(builtConfig, /Issolatej/);
    await access(path.join(dist, "src/catalog.js"));
  }
  await assert.rejects(access(path.join(dist, "assets/products/reviews")));
});

test("guidance pages use Issolatej, local assets, and valid internal destinations", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const dist = path.join(root, 'dist');
  const pages = ['', 'a-propos', 'accompagnement', 'contact', 'vos-mots', 'checkout', ...catalog.collections.map(c=>'collections/'+c.slug), ...catalog.products.map(p=>'products/'+p.slug),
    'ar', 'ar/a-propos', 'ar/accompagnement', 'ar/contact', 'ar/vos-mots', 'ar/boutique', 'ar/checkout',
    ...catalog.collections.filter(c=>c.slug!=='all').map(c=>'ar/collections/'+c.slug), ...catalog.products.map(p=>'ar/products/'+p.slug),
    ...catalog.paths.map(p=>'parcours/'+p.slug), ...catalog.paths.map(p=>'ar/parcours/'+p.slug)];
  for (const page of pages) {
    const html = await readFile(path.join(dist, page, 'index.html'), 'utf8');
    assert.match(html, /<title>[^<]+ — Issolatej<\/title>/);
    assert.doesNotMatch(html, /Om Adem|Moonrise|Grounded Health/i);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
    for (const [, destination] of html.matchAll(/(?:src|href)="(\/[^\"]*)"/g)) {
      const parsed = new URL(destination, 'http://local.test');
      const pathname = parsed.pathname, anchor = parsed.hash.slice(1);
      const relative = pathname.replace(/^\//, '');
      const target = path.join(dist, pathname.endsWith('/') ? relative + 'index.html' : relative);
      await access(target);
      if (anchor) assert.ok((await readFile(target, 'utf8')).includes('id="' + anchor + '"'), destination);
    }
  }
});


test("the first screen is light (15 December 2026, evening); Rayda's welcome stays word for word in its own section; the leaf, guidance.css and guidance.js stay locked", async () => {
  const previous = await readFile(path.join(root,'backups/issolatej-before-products-2026-10-08/guidance-pages.mjs'),'utf8');
  const current = await readFile(path.join(root,'src/guidance-pages.mjs'),'utf8');
  const currentAr = await readFile(path.join(root,'src/guidance-pages-ar.mjs'),'utf8');
  const hero = text => text.match(/const home = `(<section class="h-front"[\s\S]*?<\/section>)/)[1];
  // 15 December 2026, evening (Aymen: "the very first section should be less information"): the title, one line and
  // « Voir la boutique », then her photo. The set of four moved to « Bienvenue dans ma boutique » under it, and her
  // welcome to « Le mot de Rayda », after the shop, every word she sent on 15 November kept. That night (« organise it
  // better, on phones first »): her photo in a leaf-shaped plate, the new pieces on it, the living leaf behind the words.
  assert.ok(hero(current).includes('<h1 id="h-front-title"><span>Des créations</span><span class="h-front-accent">pour votre énergie.</span></h1>'));
  assert.ok(hero(currentAr).includes('<h1 id="h-front-title"><span>إبداعات</span><span class="h-front-accent">من أجل طاقتكم.</span></h1>'));
  for (const [text, lang] of [[current, 'fr'], [currentAr, 'ar']]) {
    assert.ok(hero(text).includes('<div class="g-botanical h-front-leaf" aria-hidden="true">${leaf}</div>'), lang + ': the living leaf behind the words');
    assert.ok(hero(text).includes("</p>${heroActions('" + lang + "')}</div>${portraitStart()}<div class=\"h-portrait-plate\"><img src=\"${leafPicture}\""), lang + ': the title, its line and the button, then her photo as a leaf on its branch');
    assert.ok(hero(text).endsWith(" fetchpriority=\"high\" /></div>${newCard('" + lang + "', shopProducts(catalog))}</div></section>"), lang + ': her photo, then the new pieces on it');
    assert.doesNotMatch(hero(text), /Shortcuts|data-welcome|h-hero-voice|heroSprig/, lang + ': nothing more in the first screen');
    assert.ok(text.includes("</div></section>\n  ${homeGuide('" + lang + "')}\n  ${welcomeChapter('" + lang + "')}\n  ${shopChapter('" + lang + "', "), lang + ': then the welcome, then the shop');
  }
  assert.ok(current.includes("${wordChapter('fr', 'Bienvenue dans l’espace dédié à votre évolution.<br />Plus qu’une simple boutique, cet univers est le compagnon de votre changement… Découvrez une collection unique de produits que j’ai personnellement conçus pour répondre à vos aspirations profondes… éveiller votre potentiel… et élever vos vibrations au quotidien.<br />Osez le changement… Renouvelez votre énergie.<br />Votre voyage vers la meilleure version de vous-même commence ici.', brand)}"));
  assert.ok(currentAr.includes("${wordChapter('ar', 'هذا الفضاء هو رفيقك في رحلة التطور و التغيير و ذلك عبر منتجات متنوعة صممتُها لتلامس احتياجاتك الحقيقية وتفتح لك آفاقاً جديدة لرفع ذبذباتك و مساعدتك على ان تكون في نسخة أفضل… خُذ بالأسباب… جدّد طاقتك… ودع رحلة التحول الإيجابي تبدأ من هنا.', brand)}"));
  assert.equal(current.match(/const leaf = ([^;]+);/)[1], previous.match(/const leaf = ([^;]+);/)[1]);
  // CSS may grow with new sections, but every original rule must stay byte-identical and only be appended to, never edited in place.
  const previousCss = await readFile(path.join(root,'backups/issolatej-before-products-2026-10-08/guidance.css'),'utf8');
  const currentCss = await readFile(path.join(root,'guidance.css'),'utf8');
  assert.ok(currentCss.startsWith(previousCss), 'guidance.css must preserve every original rule unchanged and only append new ones at the end');
  assert.equal(await readFile(path.join(root,'src/guidance.js'),'utf8'),await readFile(path.join(root,'backups/issolatej-before-products-2026-10-08/guidance.js'),'utf8'));
});

test("homepage carries the full brand narrative: a welcome, the shop's pieces in a row, Rayda's word, then the chapters (15 December 2026, evening)", async () => {
  const home = await readFile(path.join(root,'dist/index.html'),'utf8');
  const main = home.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  // The hero, then five chapters, each about one thing (24 November 2026, night): the shop, coaching and courses,
  // Rayda and her method, the clients' words, how to order. A bar of chips points at each of them, in order. Since
  // 15 December 2026 (evening) « Bienvenue dans ma boutique » comes before the shop and « Le mot de Rayda » after it.
  const chapters = ['boutique','coaching','rayda','avis','commander'];
  for (const [page, words] of [[main, ['Je suis Raida Ghrab, chercheuse en sciences énergétiques','Une lecture unique à chaque personne','Des traditions anciennes, pensées pour aujourd’hui','Composer pour vous, pas pour tout le monde.','Livraison en Tunisie pour 7 TND, paiement à la livraison ou par Wafa Cash.']],
    [(await readFile(path.join(root,'dist/ar/index.html'),'utf8')).match(/<main[^>]*>([\s\S]*?)<\/main>/)[1], ['رايدا الغراب باحثة في علوم الطاقة','قراءة فريدة لكل شخص','تقاليد قديمة، بروح اليوم','نُركّب من أجلكم، لا من أجل الجميع.','التوصيل في تونس بـ7 د.ت، والدفع عند الاستلام أو عبر وفا كاش.']]]) {
    assert.deepEqual([...page.matchAll(/<section class="([a-z-]+)[^"]*" id="([a-z]+)"/g)].map(m=>m[2]),['bienvenue','boutique','mot','coaching','rayda','avis','commander']);
    assert.equal((page.match(/<section /g)||[]).length,8);
    assert.deepEqual([...page.matchAll(/<section class="[^"]*h-chapter[^"]*" id="([a-z]+)"/g)].map(m=>m[1]),chapters);
    assert.deepEqual([...page.matchAll(/class="h-chip" href="#([a-z]+)"/g)].map(m=>m[1]),chapters);
    // The shop: every piece in a row (the new ones first and marked), the eight families and the new pieces as filters,
    // then the three needs; the homepage's older addresses (#creations, #chemins) and « Nouveautés » (#nouveautes) land there.
    const pieces = [...page.matchAll(/<li class="h-piece" data-piece data-groups="([a-z -]*)"( data-new)?><article class="s-card" data-product-card="([a-z0-9-]+)"/g)];
    assert.deepEqual(pieces.map(m=>m[3]).sort(),Array.from(catalog.products,p=>p.id).sort());
    assert.deepEqual(pieces.filter(m=>m[2]).map(m=>m[3]),['billet-cash','livre-tajalliyati-2027']);
    assert.deepEqual(pieces.slice(0,2).map(m=>m[3]),['billet-cash','livre-tajalliyati-2027'],'the new pieces come first');
    assert.deepEqual([...page.matchAll(/data-filter="([a-z-]+)"/g)].map(m=>m[1]),['all','new','bracelets','colliers','porte-cles','portefeuilles','objets-dores','bouteilles','voiture','livres']);
    // Two small groups (Miller): « Tout » and « Nouveautés », a thin line, then the families.
    assert.match(page,/data-filter="new"[^]*?<\/button><span class="h-filter-sep" aria-hidden="true"><\/span><button type="button" data-filter="bracelets"/);
    assert.equal((page.match(/h-filter-sep/g)||[]).length,1);
    for (const id of ['creations','chemins','nouveautes','bienvenue','mot']) assert.match(page,new RegExp('id="'+id+'"'),id);
    assert.equal((page.match(/<a href="\/(ar\/)?parcours\/[a-z]+\/">/g)||[]).length,3);
    assert.match(page,/data-show-new/);
    // All fifteen messages, each with its screenshot button; Rayda's words, the two pillars and the delivery terms kept.
    assert.equal((page.match(/class="h-review" data-review/g)||[]).length,15);
    assert.equal((page.match(/class="g-capture-link"/g)||[]).length,15);
    for (const text of words) assert.ok(page.includes(text),text);
  }
  // Rayda's word, every line of it, in its own section after the shop.
  const word = main.slice(main.indexOf('<section class="h-word" id="mot"'), main.indexOf('<section class="c-offers'));
  for (const line of ['Bienvenue dans l’espace dédié à votre évolution.','Plus qu’une simple boutique, cet univers est le compagnon de votre changement… Découvrez une collection unique de produits que j’ai personnellement conçus pour répondre à vos aspirations profondes… éveiller votre potentiel… et élever vos vibrations au quotidien.','Osez le changement… Renouvelez votre énergie.<br />Votre voyage vers la meilleure version de vous-même commence ici.']) assert.ok(word.includes(line),line);
  const wordAr = (await readFile(path.join(root,'dist/ar/index.html'),'utf8')).match(/<section class="h-word" id="mot"[\s\S]*?<\/section>/)[0];
  assert.ok(wordAr.includes('<p class="h-word-middle">هذا الفضاء هو رفيقك في رحلة التطور و التغيير و ذلك عبر منتجات متنوعة صممتُها لتلامس احتياجاتك الحقيقية وتفتح لك آفاقاً جديدة لرفع ذبذباتك و مساعدتك على ان تكون في نسخة أفضل…</p><p class="h-word-closing">خُذ بالأسباب… جدّد طاقتك… ودع رحلة التحول الإيجابي تبدأ من هنا.</p>'));
  // Only the homepage loads its chapters' style and script.
  assert.match(home,/<link rel="stylesheet" href="\/home\.css" \/>/);
  assert.match(home,/<script defer src="\/src\/home\.js"><\/script>/);
  assert.doesNotMatch(await readFile(path.join(root,'dist/a-propos/index.html'),'utf8'),/home\.css|src\/home\.js/);
  // One family photo per group (21 November 2026): every piece of the group side by side. On the homepage each family's
  // filter carries its photo, in its small copy.
  for (const name of ['bracelets','colliers','porte-cles','portefeuilles','objets-dores','bouteilles','voiture','livres']) {
    assert.ok(home.includes('/assets/categories/240/groupe-'+name+'.webp'), name);
    await access(path.join(root,'dist/assets/categories','groupe-'+name+'.webp'));
    await access(path.join(root,'dist/assets/categories/240','groupe-'+name+'.webp'));
  }
  const shop = await readFile(path.join(root,'dist/collections/all/index.html'),'utf8');
  assert.match(shop,/Tout découvrir/);
  assert.match(shop,/Créé pour vous/);
  assert.match(shop,/À choisir/);
  assert.match(shop,/assets\/products\/organized/);
  // The Boutique page leads with the same type-first category grid as the homepage, by design.
  assert.equal((shop.match(/class="s-category[" ]/g)||[]).length,8);
  assert.match(shop,/assets\/categories/);
});

test("price variants, unknown prices and selection totals", async () => {
  const {priceLabel,selectionTotal}=await import('../src/commerce-core.js');
  const p=id=>catalog.products.find(p=>p.id===id);
  // The heart model is no longer made (14 December): the Love bracelet has one price.
  assert.equal(priceLabel(p('bracelet-amour')),'100 TND');
  assert.equal(priceLabel(p('carte-million-dollar'),'Grande · 19 × 6 cm'),'50 TND');
  assert.equal(selectionTotal([{productId:'bracelet-bazi',quantity:2}],catalog.products),'360 TND');
  assert.equal(selectionTotal([{productId:'carte-million-dollar',variant:'Grande · 19 × 6 cm',quantity:2},{productId:'portefeuille-hafidha',quantity:1},{productId:'sur-devis',quantity:1}],[...catalog.products,{id:'sur-devis',price:null}]),'220 TND + tarifs à confirmer');
});

test("search and filters distinguish custom from non-custom pieces", async () => {
  const {filterProducts}=await import('../src/commerce-core.js');
  // The stone keyring is made from the client's BaZi map since 14 December.
  assert.equal(filterProducts(catalog.products,{mode:'custom'}).length,5);
  assert.equal(filterProducts(catalog.products,{mode:'ready'}).length,20);
  assert.equal(filterProducts(catalog.products,{search:'energie amour'}).length,1);
  assert.equal(filterProducts(catalog.products,{search:'no-such-piece'}).length,0);
  const sorted=filterProducts(catalog.products,{sort:'price-asc'});
  assert.equal(sorted[0].id,'billet-cash'); // Rayda's bill, 20 TND
  assert.equal(sorted.at(-1).id,'collier-bazi'); // the BaZi necklace, 320 TND
  // A piece without a price would come last.
  assert.equal(filterProducts([...catalog.products,{id:'sur-devis',name:'Pièce',eyebrow:'',description:'',price:null}],{sort:'price-asc'}).at(-1).id,'sur-devis');
});

test("legacy selections are validated and no personal fields persist", async () => {
  const {normalizeSelection}=await import('../src/commerce-core.js');
  const clean=normalizeSelection([null,{productId:'removed',quantity:2},{productId:'bracelet-bazi',quantity:500,note:'private',variant:'bad-value'}],catalog.products);
  assert.equal(clean.length,1);assert.equal(clean[0].quantity,20);assert.equal(clean[0].variant,'Composition sur mesure');
  assert.ok(!('note' in clean[0]));
});

test("every product photo has a lighter 480px copy for cards, thumbnails and the cart", async () => {
  const {thumbSrc}=await import('../src/commerce-core.js');
  for (const product of catalog.products) for (const image of product.images) {
    await access(path.join(root, thumbSrc(image.src).replace(/^\//, '')));
  }
  const shop = await readFile(path.join(root,'dist/collections/all/index.html'),'utf8');
  assert.match(shop,/assets\/products\/organized\/480\//);
});

test("the polish layer loads on every kind of page and French punctuation stays with its word", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const page of ['', 'vos-mots', 'collections/all', 'products/bracelet-bazi', 'checkout', 'ar', 'ar/boutique', 'ar/products/bracelet-bazi']) {
    const html = await readFile(path.join(root, 'dist', page, 'index.html'), 'utf8');
    assert.match(html, /href="\/polish\.css"/);
    assert.match(html, /src="\/src\/ux\.js"/);
  }
  const shop = await readFile(path.join(root,'dist/collections/all/index.html'),'utf8');
  assert.match(shop,/pièces \?/);
  assert.doesNotMatch(shop,/pièces \?/);
});

test("reviews quote the clients' Arabic word for word, with a labelled French translation on French pages", async () => {
  // Since 24 November 2026: the 15 messages Rayda sent on 22 November replace the earlier five, each with the client's
  // name as she wrote it; a daughter's first name is shortened to « ر. » as she asked.
  const { reviews } = await import('../src/reviews.mjs');
  assert.equal(reviews.length, 15);
  assert.equal(new Set(reviews.map((r) => r.id)).size, 15);
  for (const review of reviews) {
    assert.match(review.name, /^[\u0600-\u06FF ]+$/, review.id);
    assert.ok(review.theme && review.context && review.ar && review.fr, review.id);
    assert.doesNotMatch(review.ar + review.fr, /(^|\s)(ريما|Rima)(\s|$)/, review.id);
  }
  assert.ok(reviews.find((r) => r.id === 'fatma-fille').ar.includes('الحمدلله ر. جابت معدل'));
  const page = await readFile(path.join(root, 'dist/vos-mots/index.html'), 'utf8');
  assert.equal((page.match(/<blockquote lang="ar" dir="rtl">/g) || []).length, 15);
  assert.equal((page.match(/class="g-translation"/g) || []).length, 15);
  assert.equal((page.match(/<bdi class="g-review-name" lang="ar" dir="rtl">/g) || []).length, 15);
  assert.ok(page.includes('<bdi class="g-review-name" lang="ar" dir="rtl">ندى نصري</bdi> · À propos de ses bracelets'));
  assert.match(page, /Traduit de l’arabe/);
  assert.match(page, /family=Markazi\+Text/);
  assert.match(page, /<p class="g-reviews-note">[^<]*ne garantissent aucun résultat/);
  const ar = await readFile(path.join(root, 'dist/ar/vos-mots/index.html'), 'utf8');
  assert.ok(ar.includes('ربي يحفضك و يعزك يا مدام رايدة يا سمحة ربي يعزك'));
  assert.ok(ar.includes('سهام شيخاوي · رسالة وصلت لرايدا'));
  assert.match(ar, /<p class="g-reviews-note">[^<]*ولا تضمن أي نتيجة/);
  assert.doesNotMatch(ar, /g-translation/);
  for (const html of [page, ar]) assert.doesNotMatch(html, /(^|[\s>«])ريما([\s<»]|$)/);
  // The homepage opens with the first message and its client's name.
  const home = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  assert.ok(home.includes('<bdi class="g-review-name" lang="ar" dir="rtl">سهام شيخاوي</bdi> · Message reçu par Rayda'));
});

test("each review opens its real screenshot: one button per review, with profile pictures and the daughter's name blurred", async () => {
  // Since 24 November 2026 (the user's request): a button under every review opens the screenshot Rayda sent of that
  // message, in a dialog built by src/ux.js; without JavaScript the link opens the picture itself.
  const { reviews } = await import('../src/reviews.mjs');
  const { reviewCaptures, captureSrc } = await import('../src/review-captures.mjs');
  assert.deepEqual(Object.keys(reviewCaptures).sort(), reviews.map((r) => r.id).sort());
  const webpSize = (buf) => {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    if (kind === 'VP8L') { const bits = buf.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
    return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
  };
  for (const [id, size] of Object.entries(reviewCaptures)) {
    const file = await readFile(path.join(root, 'dist', captureSrc(id)));
    assert.deepEqual(webpSize(file), [size.width, size.height], id);
    assert.ok(size.width <= 900, id);
  }
  const fr = await readFile(path.join(root, 'dist/vos-mots/index.html'), 'utf8');
  const ar = await readFile(path.join(root, 'dist/ar/vos-mots/index.html'), 'utf8');
  for (const [html, label] of [[fr, 'Voir la capture d’écran'], [ar, 'شاهدوا صورة الرسالة']]) {
    const links = [...html.matchAll(/<a class="g-capture-link" href="([^"]+)" data-capture="(\d+)x(\d+)"[^>]*>.*?<span>([^<]+)<\/span><\/a>/g)];
    assert.deepEqual(links.map((m) => m[1]), reviews.map((r) => captureSrc(r.id)));
    for (const m of links) assert.equal(m[4], label);
  }
  assert.equal((fr.match(/Les photos de profil sont floutées\./g) || []).length, 14);
  assert.equal((fr.match(/Les photos de profil et le prénom de sa fille sont floutés\./g) || []).length, 1);
  assert.equal((ar.match(/صور الملف الشخصي مموّهة\./g) || []).length, 14);
  assert.equal((ar.match(/صور الملف الشخصي واسم ابنتها مموّهة\./g) || []).length, 1);
  // The homepage's messages (all fifteen since 24 November 2026, night, one at a time) and the excerpts on the love
  // bracelet's page (Nadia's, since 17 December 2026; on the BaZi bracelet's before) and the BaZi necklace's have
  // their button too.
  for (const [file, id, count] of [['index.html', 'sihem-calme', 15], ['ar/index.html', 'sihem-calme', 15], ['products/bracelet-amour/index.html', 'nadia-bracelet', 1], ['ar/products/bracelet-amour/index.html', 'nadia-bracelet', 1], ['products/collier-bazi/index.html', 'ichraf-collier', 1], ['ar/products/collier-bazi/index.html', 'ichraf-collier', 1]]) {
    const html = await readFile(path.join(root, 'dist', file), 'utf8');
    assert.equal((html.match(/class="g-capture-link"/g) || []).length, count, file);
    assert.ok(html.includes(`<a class="g-capture-link" href="${captureSrc(id)}"`), file);
    assert.match(html, /<script defer src="\/src\/ux\.js">/, file);
  }
  const ux = await readFile(path.join(root, 'dist/src/ux.js'), 'utf8');
  assert.match(ux, /querySelectorAll\('a\[data-capture\]'\)/);
  assert.match(ux, /showModal\(\)/);
});

test("delivery is 7 TND on every order and the phone number is asked twice at checkout", async () => {
  const { DELIVERY_FEE, selectionTotalWithDelivery } = await import('../src/commerce-core.js');
  assert.equal(DELIVERY_FEE, 7);
  assert.equal(selectionTotalWithDelivery([{productId:'bracelet-bazi',quantity:2}],catalog.products),'367 TND');
  assert.equal(selectionTotalWithDelivery([{productId:'sur-devis',quantity:1}],[...catalog.products,{id:'sur-devis',price:null}]),'7 TND + tarifs à confirmer');
  for (const page of ['checkout', 'ar/checkout']) {
    const html = await readFile(path.join(root, 'dist', page, 'index.html'), 'utf8');
    assert.match(html, /name="phone"[^>]*required/);
    assert.match(html, /name="phoneConfirm"[^>]*required/);
    assert.match(html, /data-checkout-grand-total/);
  }
});

test("product pages carry Rayda's own description: her Arabic on /ar/, its French translation on French pages", async () => {
  const { productTexts } = await import('../src/product-texts.mjs');
  for (const product of catalog.products.filter(p => productTexts[p.id])) {
    for (const page of ['products/', 'ar/products/']) {
      const html = await readFile(path.join(root, 'dist', page + product.slug, 'index.html'), 'utf8');
      assert.match(html, /<div class="s-story" id="description"[ >]/);
      assert.match(html, /href="#description"/);
    }
  }
  const fleur = await readFile(path.join(root, 'dist/ar/products/fleur-de-vie/index.html'), 'utf8');
  assert.ok(fleur.includes('أعجوبة التناغم الكوني'));
});

test("product pages get to the point: a line on the piece, the price, one order button, no internal notes", async () => {
  const { productPitch } = await import('../src/product-pitch.mjs');
  for (const product of catalog.products) {
    for (const [page, lang] of [['products/', 'fr'], ['ar/products/', 'ar']]) {
      const html = await readFile(path.join(root, 'dist', page + product.slug, 'index.html'), 'utf8');
      assert.ok(productPitch[product.id]?.[lang], 'missing pitch for ' + product.id + ' (' + lang + ')');
      assert.match(html, /<p class="s-pitch">/);
      assert.equal((html.match(/class="g-button s-add" data-intent="buy"/g) || []).length, 1, product.id);
      assert.doesNotMatch(html, /À confirmer avec Rayda|تُؤكَّد مع رايدة|Prix non communiqué dans les éléments reçus|name="quantity" type="number"/);
      // Models, sizes and colours are buttons to tap, keyed on the catalogue's own values (prices and photos use them).
      const variants = product.options?.variant || [];
      if (variants.length > 1) for (const value of variants) assert.ok(html.includes('type="radio" name="variant" value="' + value + '"'), product.id + ': ' + value);
    }
  }
});

test("client words on product pages are exact pieces of real messages, shown like on Vos mots", async () => {
  const { productReviewParts } = await import('../src/product-pitch.mjs');
  const { reviews } = await import('../src/reviews.mjs');
  const flat = text => text.replace(/\s+/g, ' ');
  for (const [productId, parts] of Object.entries(productReviewParts)) {
    const review = reviews.find(r => r.id === parts.id);
    for (const piece of parts.ar) assert.ok(flat(review.ar).includes(piece), productId + ': ' + piece);
    for (const piece of parts.fr) assert.ok(flat(review.fr).includes(piece), productId + ': ' + piece);
    const slug = catalog.products.find(p => p.id === productId).slug;
    const fr = await readFile(path.join(root, 'dist/products', slug, 'index.html'), 'utf8');
    assert.match(fr, /family=Markazi\+Text/);
    assert.match(fr, /Traduit de l’arabe/);
  }
});

test("the product page styles change layout and sizes only, never the site's fonts", async () => {
  const css = await readFile(path.join(root, 'commerce.css'), 'utf8');
  const block = css.slice(css.indexOf('/* Product pages that get to the point')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(block.length > 200);
  assert.doesNotMatch(block, /font-family|font:/);
});

test("every page layers the site's two colours with layers.css, which never changes a typeface", async () => {
  const css = await readFile(path.join(root, 'layers.css'), 'utf8');
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font:/);
  for (const page of ['index.html', 'vos-mots/index.html', 'collections/all/index.html', 'products/bracelet-bazi/index.html', 'checkout/index.html', 'ar/index.html', 'ar/boutique/index.html', 'ar/products/bracelet-bazi/index.html', 'ar/checkout/index.html']) {
    const html = await readFile(path.join(root, 'dist', page), 'utf8');
    assert.match(html, /href="\/polish\.css" \/><link rel="stylesheet" href="\/layers\.css" \/>/, page);
  }
});

test("colour preferences are swatches keyed on the catalogue's own values, in French and Arabic", async () => {
  for (const product of catalog.products.filter(p => p.options?.palettes?.length)) {
    for (const page of ['products/', 'ar/products/']) {
      const html = await readFile(path.join(root, 'dist', page + product.slug, 'index.html'), 'utf8');
      for (const value of product.options.palettes) assert.ok(html.includes('type="radio" name="palette" value="' + value + '"'), product.id + ': ' + value);
      assert.doesNotMatch(html, /<select name="palette">/);
    }
  }
});

test("the language switch on French pages reads عر in Arabic letters, in the site's Arabic typeface", async () => {
  // Since 15 December 2026 (night) it shows both languages side by side, the one being read lit (« FR » here, « عر »
  // on Arabic pages): Aymen found that the lone « عر » did not say « this switches the language ».
  for (const page of ['index.html', 'vos-mots/index.html', 'collections/all/index.html', 'products/bracelet-bazi/index.html', 'checkout/index.html']) {
    const html = await readFile(path.join(root, 'dist', page), 'utf8');
    assert.match(html, /<a class="g-lang-switch" href="[^"]+" aria-label="اقرأ بالعربية"><svg[^>]*>.*?<\/svg><span class="g-lang-pair"><span class="g-lang-on">FR<\/span><span lang="ar" dir="rtl">عر<\/span><\/span><\/a>/, page);
    assert.doesNotMatch(html, /<span>AR<\/span>/, page);
    assert.match(html, /family=Tajawal:wght@700&text=%D8%B9%D8%B1/, page);
  }
  const polish = await readFile(path.join(root, 'polish.css'), 'utf8');
  assert.match(polish, /\.g-lang-switch span\[lang="ar"\]\{font-family:var\(--sans\);/);
  const arabic = await readFile(path.join(root, 'dist/ar/index.html'), 'utf8');
  assert.match(arabic, /<a class="g-lang-switch" href="\/" aria-label="Lire en français"><svg[^>]*>.*?<\/svg><span class="g-lang-pair"><span class="g-lang-on" lang="ar" dir="rtl">عر<\/span><span>FR<\/span><\/span><\/a>/);
  const bar = await readFile(path.join(root, 'tabbar.css'), 'utf8');
  const from = bar.indexOf('The language switch reads as a switch');
  const block = bar.slice(from, bar.indexOf('@media(prefers-reduced-motion:reduce){', from));
  assert.ok(from > 0 && block.includes('.g-lang-switch.is-switching .g-lang-pair.g-lang-pair::before{translate:calc(100% * var(--dx,1)) 0}'), 'pressed, the lit pill glides to the other language');
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b|rgb\(|font:/i);
  assert.ok((await readFile(path.join(root, 'src/header.js'), 'utf8')).includes("link.classList.add('is-switching')"));
});

test("the homepage keeps Rayda's own photo as it is and styles only its frame", async () => {
  for (const page of ['index.html', 'ar/index.html']) {
    const html = await readFile(path.join(root, 'dist', page), 'utf8');
    // Since 15 December 2026 (night) her photo sits in the first screen's leaf-shaped plate; since 16 December it is
    // a closer crop of her own photo (her word: only she shows, without the car), cropped and never retouched.
    assert.match(html, /<div class="h-portrait-plate"><img src="\/assets\/brand\/rayda-feuille\.jpg"/, page);
  }
  const css = (await readFile(path.join(root, 'layers.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.g-hero-photo\{[^}]*border-inline-start:16px solid var\(--cream\);margin-inline-start:-16px/);
  assert.doesNotMatch(css, /\.g-hero-photo img/);
  // The plate only frames and moves the photo: no filter changes her picture.
  const flow = (await readFile(path.join(root, 'flow.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const plateImage = flow.match(/\.h-portrait-plate img\{([^}]*)\}/)[1];
  assert.match(plateImage, /object-fit:cover/);
  for (const rule of flow.matchAll(/\.h-portrait-plate img\{([^}]*)\}/g)) assert.doesNotMatch(rule[1], /filter|blur|opacity/);
});

test("product photos keep their size and crop: the main photo is shown whole and only its corners are rounded", async () => {
  const css = (await readFile(path.join(root, 'layers.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = css.match(/\.s-main-image>img\{([^}]*)\}/)[1];
  assert.match(rule, /max-width:100%;max-height:100%/);
  assert.match(rule, /border-radius:/);
  assert.doesNotMatch(rule, /object-fit|padding|transform|scale/);
});
test("AI photos follow each lifestyle scene instead of Rayda's photos, colours show their own photo, and the gallery says so", async () => {
  const ai = catalog.products.filter((p) => p.images.some((image) => image.src.includes('-ai-')));
  assert.equal(ai.length, 23);
  for (const p of ai) {
    // The lifestyle scene first (the BaZi necklace and Rayda's bill have none), then only ChatGPT photos. The bill
    // alone ends on Rayda's own two photos (16 December), for the banknote's small print.
    const scene = p.images[0].src.endsWith('-ugc.jpg');
    assert.ok(scene || p.id === 'collier-bazi' || p.id === 'billet-cash', p.id + ' keeps its lifestyle photo first');
    if (scene) assert.equal(p.coverImageIndex, 0);
    for (const image of p.images.slice(scene ? 1 : 0, p.id === 'billet-cash' ? -2 : undefined)) {
      assert.match(image.src, new RegExp('/' + p.id + '-ai-[a-z-]+\\.jpg$'));
      assert.ok(image.alt.length > 10);
    }
  }
  assert.equal(ai.reduce((n, p) => n + p.images.filter((image) => image.src.includes('-ai-')).length, 0), 87);
  // Rayda sells the wallet in green, yellow and red only: no pink photo, and the group photo shows three.
  assert.ok(!catalog.products.find((p) => p.id === 'portefeuille-hafidha').images.some((image) => /rose|ai-couleurs/.test(image.src)));
  // The wallet's colour is chosen from the client's birth date, so it has no colour buttons.
  const wallet = catalog.products.find((p) => p.id === 'portefeuille-hafidha');
  assert.equal(wallet.options?.variant, undefined);
  assert.equal(wallet.variantImageIndex, undefined);
  // The Love bracelet's heart model is no longer made (14 December): no model to pick, no heart photo.
  const amour = catalog.products.find((p) => p.id === 'bracelet-amour');
  assert.equal(amour.options?.variant, undefined);
  assert.equal(amour.variantImageIndex, undefined);
  assert.ok(!amour.images.some((image) => /coeur/.test(image.src)));
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const fr = await readFile(path.join(root, 'dist/products/bracelet-bazi/index.html'), 'utf8');
  assert.match(fr, /Les photos sont des mises en scène créées à partir des photos de Rayda\. Votre pièce est composée pour vous/);
  const ar = await readFile(path.join(root, 'dist/ar/products/bracelet-bazi/index.html'), 'utf8');
  assert.match(ar, /الصور مشاهد مُعَدّة انطلاقًا من صور رايدا\./);
  // Only her bill's page says that some photos are her own (the two that close its gallery): elsewhere none is shown
  // as she sent it.
  for (const p of catalog.products) for (const dir of ['products/', 'ar/products/']) {
    const html = await readFile(path.join(root, 'dist', dir + p.slug, 'index.html'), 'utf8');
    if (p.id === 'billet-cash') assert.match(html, dir === 'products/' ? /Les premières photos sont des mises en scène créées à partir des photos de Rayda\s; les suivantes sont ses propres photos\./ : /الصور الأولى مشاهد مُعَدّة انطلاقًا من صور رايدا، وما يليها صورها الخاصة\./, dir + p.slug);
    else assert.doesNotMatch(html, /ses propres photos|صورها الخاصة/, dir + p.slug);
  }
});
test("Rayda's notes: wallet name and price, her name in Arabic, no promised call or money, and the checkout questions", async () => {
  const wallet = catalog.products.find((p) => p.id === 'portefeuille-hafidha');
  assert.equal(wallet.price.min, 120);
  assert.ok(!wallet.details.some((line) => /promesse|garantit /.test(line)));
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const walletAr = await readFile(path.join(root, 'dist/ar/products/portefeuille-hafidha/index.html'), 'utf8');
  assert.match(walletAr, /<h1[^>]*>حافظة المال<\/h1>/);
  assert.doesNotMatch(walletAr, /محفظة حافظة المال|لا وعد بنتيجة مالية|name="variant" value="Vert"/);
  assert.match(walletAr, /120/);
  const reviews = await readFile(path.join(root, 'src/reviews.mjs'), 'utf8');
  for (const file of ['dist/ar/index.html', 'dist/ar/checkout/index.html', 'dist/ar/products/bracelet-bazi/index.html', 'dist/products/bracelet-bazi/index.html', 'dist/checkout/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    // Her name ends in alif; the only "رايدة" left is inside a client's own message, quoted word for word.
    const stray = (html.match(/[^<>]*رايدة[^<>]*/g) || []).filter((text) => !reviews.includes(text.trim().replace(/^«\s*/, '').slice(0, 30)));
    assert.deepEqual(stray, [], file);
    // No call is promised in the order's steps (Rayda, 14 December: the client types the address). Since 17 December
    // (Aymen) Rayda calls once a Wafa Cash payment is made, and only the Wafa Cash texts say so.
    const outsideWafa = html.replace(/<div class="s-wafa" data-wafa-box hidden>[\s\S]*?<\/div>|<p data-result-wafa hidden>[\s\S]*?<\/p>|<p class="s-small" data-if-digital hidden>[^<]*<\/p>/g, '');
    assert.doesNotMatch(outsideWafa, /Rayda vous appelle|Rayda vous recontacte|تتصل بكم رايد|تتواصل رايد/, file);
  }
  for (const file of ['dist/checkout/index.html', 'dist/ar/checkout/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    assert.match(html, /name="birthDate" type="date"[^>]*required/);
    assert.match(html, /<textarea name="goals"[^>]*required/);
    assert.match(html, /confidentielles et anonymes|الخصوصية وعدم الكشف عن الهوية/);
  }
});
test("emphasis.css is on every page, never sets a typeface, and personalised pieces say they are chosen for the buyer", async () => {
  const css = (await readFile(path.join(root, 'emphasis.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /font-family|font\s*:/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, 'colours come from the site tokens');
  for (const p of catalog.products) assert.equal(p.options?.palettes, undefined, p.id + ' has no colour preference picker');
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const file of ['dist/index.html', 'dist/ar/index.html', 'dist/products/bracelet-bazi/index.html', 'dist/ar/checkout/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    assert.ok(html.indexOf('/emphasis.css') > html.indexOf('/layers.css'), file);
  }
  // Rayda, 14 December: the box says how the piece is prepared from the birth date, never what the client doesn't choose
  // ("مش نقولولهم لي تختارون"); her own sentence for the BaZi necklace, the same wording for her other pieces.
  for (const id of ['bracelet-bazi', 'collier-bazi', 'portefeuille-hafidha', 'porte-cles-pierre']) {
    const fr = await readFile(path.join(root, 'dist/products/' + id + '/index.html'), 'utf8');
    const ar = await readFile(path.join(root, 'dist/ar/products/' + id + '/index.html'), 'utf8');
    assert.match(fr, /class="s-tailored"><b>Préparé pour vous\.<\/b> (Le bracelet est préparé|Le collier est préparé|Le porte-clés est préparé|La couleur de votre portefeuille est choisie) selon votre date de naissance/, id);
    assert.match(ar, /class="s-tailored"><b>تُحضَّر لك أنت\.<\/b> يتم (إعداد|اختيار)/, id);
    assert.doesNotMatch(fr, /Vous ne choisissez|pas choisi sur catalogue/, id);
    assert.doesNotMatch(ar, /لا تختارون|لا حسب الاختيار/, id);
  }
  assert.match(await readFile(path.join(root, 'dist/ar/products/collier-bazi/index.html'), 'utf8'), /يتم إعداد القلادة بحسب تاريخ ميلادك، وبناءً على هذا يقع اختيار الأحجار التي تتناسب مع خريطتك الطاقية\./);
  assert.doesNotMatch(await readFile(path.join(root, 'dist/products/decor-abondance/index.html'), 'utf8'), /s-tailored/);
});
test("motion.css and motion.js load last on every page, respect reduced motion and never set a typeface", async () => {
  const css = (await readFile(path.join(root, 'motion.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /font-family|font\s*:/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, 'colours come from the site tokens');
  assert.match(css, /prefers-reduced-motion:reduce/);
  const js = await readFile(path.join(root, 'src/motion.js'), 'utf8');
  assert.match(js, /prefers-reduced-motion: reduce/);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const file of ['dist/index.html', 'dist/ar/index.html', 'dist/products/cle-de-vie/index.html', 'dist/ar/checkout/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    assert.ok(html.indexOf('/motion.css') > html.indexOf('/emphasis.css'), file);
    assert.match(html, /<script defer src="\/src\/motion\.js"><\/script>/, file);
  }
  // Miller's law: the checkout form is cut into numbered groups: you, delivery, the birth date for a piece made for
  // you, (14 December) the student for the book « Votre excellence est votre choix », and (15 December) how to pay.
  // commerce.js numbers the groups that are shown, in order.
  for (const file of ['dist/checkout/index.html', 'dist/ar/checkout/index.html']) {
    assert.equal(((await readFile(path.join(root, file), 'utf8')).match(/class="s-form-step"/g) || []).length, 5, file);
  }
});
test("Rayda's welcome and who-is texts lead the home pages, in French and in Arabic", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const fr = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  for (const text of ['Votre voyage vers la meilleure version de vous-même commence ici.', '<h2 id="h-rayda-title">Qui est Rayda\u00a0?</h2>', '<blockquote>Je suis Raida Ghrab, chercheuse en sciences énergétiques, en programmation du subconscient et Grand Maître en Reiki de l’Argent.</blockquote>', 'fondatrice de la marque I$$OLATEJ depuis 2017']) assert.ok(fr.includes(text), text);
  const ar = await readFile(path.join(root, 'dist/ar/index.html'), 'utf8');
  for (const text of ['ودع رحلة التحول الإيجابي تبدأ من هنا.', '<h2 id="h-rayda-title">من هي رايدا؟</h2>', '<blockquote>رايدا الغراب باحثة في علوم الطاقة و برمجة اللاوعي و جراند ماستر في ريكي المال</blockquote>', 'من بين رسائلي في الحياة مساعدتك على تطوير نسختك.']) assert.ok(ar.includes(text), text);
  // The old bio paragraphs are gone, replaced by her own words.
  assert.doesNotMatch(fr, /quatre mots qu’elle porte comme une signature/);
});
test("Rayda's book: three editions at 35, 42 and 45 TND, and her baccalaureate text only for that edition", async () => {
  const { priceLabel, priceLabelAr } = await import('../src/commerce-core.js');
  const book = catalog.products.find((p) => p.id === 'livre-excellence');
  assert.deepEqual([...book.options.variant], ['Primaire', 'Collège et lycée', 'Baccalauréat']);
  assert.equal(book.custom, false);
  assert.equal(priceLabel(book, 'Baccalauréat'), '45 TND');
  assert.equal(priceLabel(book, 'Primaire'), '35 TND');
  assert.equal(priceLabel(book, 'Collège et lycée'), '42 TND');
  assert.equal(priceLabelAr(book, 'Collège et lycée'), '42 د.ت');
  for (const [value, shot] of [['Primaire', 'primaire'], ['Collège et lycée', 'college'], ['Baccalauréat', 'bac']]) assert.match(book.images[book.variantImageIndex[value]].src, new RegExp('-ai-' + shot + '-'));
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const [page, bac, general] of [['products/', 'En année de Baccalauréat, le vrai problème', 'La vraie réussite scolaire prend sa source à l’intérieur'], ['ar/products/', 'في سنة الباكالوريا، المشكلة ليست في صعوبة الدروس', 'تبدأ رحلة التميز الدراسي الحقيقي من الداخل']]) {
    const html = await readFile(path.join(root, 'dist', page + 'livre-excellence', 'index.html'), 'utf8');
    // The main text stands for the first two editions and shows first; the baccalaureate text waits, hidden, for its edition.
    const main = html.match(/<div class="s-story" id="description" data-for-variants="Primaire\|Collège et lycée">([\s\S]*?)<\/section>/)[1];
    const bacBlock = html.match(/<div class="s-story" id="description-baccalaureat" data-for-variants="Baccalauréat" hidden>([\s\S]*?)<\/section>/)[1];
    assert.ok(main.indexOf(general) > -1 && main.indexOf(general) < main.indexOf('id="description-baccalaureat"'), page);
    assert.ok(bacBlock.includes(bac), page);
    assert.ok(!main.slice(0, main.indexOf('id="description-baccalaureat"')).includes(bac), page);
  }
  const css = await readFile(path.join(root, 'commerce.css'), 'utf8');
  assert.match(css, /\.s-story\[hidden\]\{display:none\}/);
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  assert.match(js, /data-for-variants/);
  // Every printed edition has its price, so "the price is given when we call you" waits, hidden, for the PDF (its
  // price is still to confirm, 3 December 2026).
  const fr = await readFile(path.join(root, 'dist/products/livre-excellence/index.html'), 'utf8');
  // Since 16 December 2026 the book has no PDF (Rayda: it was never made as one), so no price is left to confirm.
  assert.doesNotMatch(fr, /data-price-unknown|name="format"/);
  assert.match(js, /\[data-price-unknown\]/);
});
test("the learning accessories are prepared from the birth date: 100 TND for the bracelet and the cord necklace, 130 TND for the gold chain", async () => {
  const { priceLabel } = await import('../src/commerce-core.js');
  const piece = catalog.products.find((p) => p.id === 'accessoires-apprentissage');
  assert.equal(piece.custom, true);
  assert.equal(priceLabel(piece, 'Bracelet'), '100 TND');
  assert.equal(priceLabel(piece, 'Collier sur cordon'), '100 TND');
  assert.equal(priceLabel(piece, 'Collier sur chaîne dorée'), '130 TND');
  for (const slug of ['apprentissage', 'bracelets', 'colliers']) assert.ok(catalog.collections.find((c) => c.slug === slug).productIds.includes(piece.id), slug);
  // The books and the accessories each have their own type (and card), not one shared study collection.
  assert.deepEqual([...catalog.collections.find((c) => c.slug === 'livres').productIds], ['livre-tajalliyati-2027', 'livre-excellence']);
  assert.deepEqual([...catalog.collections.find((c) => c.slug === 'apprentissage').productIds], ['accessoires-apprentissage', 'bouteille-verre']);
  assert.equal(catalog.collections.find((c) => c.slug === 'excellence-scolaire'), undefined);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const ar = await readFile(path.join(root, 'dist/ar/products/accessoires-apprentissage/index.html'), 'utf8');
  for (const text of ['<h1>أكسسوارات تفعيل طاقة التعلم</h1>', 'تعتمد هذه المجموعة على ترددات الأحجار الكريمة', 'يتم إعداد القطعة بناءا على تاريخ الولادة', 'الأحجار يمكن أن تختلف من حيث العدد و النوع و الشكل و الحجم.']) assert.ok(ar.includes(text), text);
  const fr = await readFile(path.join(root, 'dist/products/accessoires-apprentissage/index.html'), 'utf8');
  assert.match(fr, /class="s-tailored"><b>Préparé pour vous\.<\/b> Vous choisissez la pièce/);
  assert.doesNotMatch(fr, /Le prix vous est donné/);
  // Her own French text (15 November), in place of the translation the page had before.
  for (const text of ['Cette collection s’appuie sur les fréquences des pierres précieuses', 'je veille sur l’aspect énergétique de chaque pièce', 'les Beaux Noms d’Allah (Al-Asma Al-Husna) et le Saint Coran.']) assert.ok(fr.includes(text), text);
  // Since 21 November 2026 the accessories sit in the Bracelets and Colliers groups (and their own collection page);
  // the Boutique shows the eight groups, ending with the car pendants and the book. On the home pages (since
  // 15 December 2026, evening) the eight groups are the filters of the shop's row, in the same order, and the
  // accessories show under both Bracelets and Colliers.
  for (const file of ['dist/index.html', 'dist/collections/all/index.html', 'dist/ar/index.html', 'dist/ar/boutique/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    assert.doesNotMatch(html, /s-category-wide|excellence-scolaire/, file);
    if (/dist\/(ar\/)?index\.html$/.test(file)) {
      const groups = [...html.matchAll(/data-filter="([a-z-]+)"/g)].map((m) => m[1]).slice(2);
      assert.equal(groups.length, 8, file);
      assert.deepEqual(groups.slice(6), ['voiture', 'livres'], file);
      assert.match(html, /<li class="h-piece" data-piece data-groups="bracelets colliers"><article class="s-card" data-product-card="accessoires-apprentissage"/, file);
      continue;
    }
    const cards = [...html.matchAll(/<a class="s-category" href="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(cards.length, 8, file);
    assert.match(cards[6], /\/collections\/voiture\/$/, file);
    // Since 3 December 2026 the Livres group holds two books, so it opens its collection.
    assert.match(cards[7], /\/collections\/livres\/$/, file);
  }
});
test("paths: the home page and the Boutique open with Rayda's collections, each door leading to a page with only its pieces", async () => {
  const { pathsAr } = await import('../src/catalog-ar.mjs');
  assert.deepEqual([...catalog.paths.map((p) => p.slug)], ['etudes', 'abondance', 'amour']);
  for (const p of catalog.paths) {
    assert.match(p.slug, /^[a-z-]+$/);
    assert.ok(p.name && p.summary && p.description && p.productIds.length, p.slug);
    for (const id of p.productIds) assert.ok(catalog.products.some((x) => x.id === id), p.slug + ' ' + id);
    assert.ok(pathsAr[p.slug]?.name && pathsAr[p.slug].summary && pathsAr[p.slug].description, p.slug);
  }
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  // At the top of the Boutique, before the product types. On the home pages (since 15 December 2026, evening) they are
  // the shop chapter's « Ou par besoin », under the row of pieces.
  for (const [file, prefix] of [['dist/index.html', ''], ['dist/collections/all/index.html', ''], ['dist/ar/index.html', '/ar'], ['dist/ar/boutique/index.html', '/ar']]) {
    const main = (await readFile(path.join(root, file), 'utf8')).match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
    if (file.endsWith('dist/index.html') || file.endsWith('ar/index.html')) {
      const shop = main.indexOf('<section class="s-home-categories h-chapter h-shop" id="boutique"');
      const needs = main.indexOf('<div class="h-needs" id="chemins">');
      assert.ok(shop > -1 && shop < main.indexOf('data-rail-track') && main.indexOf('data-rail-track') < needs, file);
      const doors = [...main.slice(needs).matchAll(/<li><a href="([^"]+)">/g)].slice(0, 3).map((m) => m[1]);
      assert.deepEqual(doors, [...catalog.paths.map((p) => prefix + '/parcours/' + p.slug + '/')], file);
    } else {
      const at = main.indexOf('<section class="g-paths" id="chemins"');
      assert.ok(at > -1 && at < main.indexOf('class="s-category-grid"'), file);
      const doors = [...main.matchAll(/<a class="g-path" href="([^"]+)">/g)].map((m) => m[1]);
      assert.deepEqual(doors, [...catalog.paths.map((p) => prefix + '/parcours/' + p.slug + '/')], file);
    }
  }
  const home = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  // "/#chemins" (and "/ar/#chemins") opens the home page at the paths, for links Rayda shares.
  assert.ok(home.indexOf('id="chemins"') > home.indexOf('<section class="g-hero">'));
  // Each path's page holds exactly its pieces, in French and in Arabic, and links to the other paths.
  for (const p of catalog.paths) {
    for (const prefix of ['', 'ar/']) {
      const html = await readFile(path.join(root, 'dist', prefix + 'parcours', p.slug, 'index.html'), 'utf8');
      assert.deepEqual([...html.matchAll(/data-product-card="([^"]+)"/g)].map((m) => m[1]), [...p.productIds], prefix + p.slug);
      for (const other of catalog.paths.filter((o) => o.slug !== p.slug)) assert.ok(html.includes('href="/' + prefix + 'parcours/' + other.slug + '/"'), prefix + p.slug + ' → ' + other.slug);
    }
  }
  // Her three collections by her own names ("مجموعة التألق العلمي", "مجموعة الوفرة", "مجموعة الحب").
  for (const [slug, fr, ar] of [['etudes', 'Excellence scolaire', 'التألق العلمي'], ['abondance', 'Abondance', 'الوفرة'], ['amour', 'Amour', 'الحب']]) {
    assert.ok((await readFile(path.join(root, 'dist/parcours', slug, 'index.html'), 'utf8')).includes('<h1>' + fr + '</h1>'), slug);
    assert.ok((await readFile(path.join(root, 'dist/ar/parcours', slug, 'index.html'), 'utf8')).includes('<h1>' + ar + '</h1>'), 'ar ' + slug);
  }
  assert.ok(pathsAr.etudes.description.startsWith('مجموعة التألق العلمي'));
  assert.ok(pathsAr.abondance.description.startsWith('مجموعة الوفرة'));
});
test("the bottle, the key necklace and the Feng Shui coins: her prices, her own texts, a scene, then ChatGPT photos", async () => {
  const { priceLabel, priceLabelAr } = await import('../src/commerce-core.js');
  const byId = (id) => catalog.products.find((p) => p.id === id);
  const bottle = byId('bouteille-verre'), key = byId('collier-cle'), coins = byId('pieces-feng-shui');
  assert.equal(priceLabel(bottle), '55 TND');
  assert.equal(priceLabel(key, 'Collier standard'), '45 TND');
  assert.equal(priceLabel(key, 'Collier long'), '55 TND');
  assert.equal(priceLabelAr(key, 'Collier long'), '55 د.ت');
  // Her price for the coins came on 19 November ("ثمنها 45", in reply to her own photo of them).
  assert.equal(priceLabel(coins), '45 TND');
  for (const p of [bottle, key, coins]) {
    assert.equal(p.custom, false, p.id);
    // A lifestyle scene first (the cover), then ChatGPT photos made from her photos (21 November). The bottle has
    // only its scene, which carries her real print.
    assert.match(p.images[0].src, new RegExp('/organized/' + p.id + '-ugc\\.jpg$'), p.id);
    assert.equal(p.coverImageIndex, 0);
    assert.ok(p.images.slice(1).every((image) => new RegExp('/organized/' + p.id + '-ai-[a-z-]+\\.jpg$').test(image.src)), p.id);
  }
  assert.deepEqual([bottle.images.length, key.images.length, coins.images.length], [1, 3, 3]);
  assert.ok(catalog.collections.find((c) => c.slug === 'apprentissage').productIds.includes('bouteille-verre'));
  assert.ok(catalog.collections.find((c) => c.slug === 'colliers').productIds.includes('collier-cle'));
  assert.ok(catalog.collections.find((c) => c.slug === 'objets-dores').productIds.includes('pieces-feng-shui'));
  // Her collections: the bottle with the book and the accessories; the key necklace, the BaZi bracelet and the coins
  // with the wallet, the card and the dollar-crown-infinity décor. The Clé de Vie is not in her list.
  const pieces = (slug) => [...catalog.paths.find((p) => p.slug === slug).productIds];
  assert.deepEqual(pieces('etudes'), ['livre-excellence', 'accessoires-apprentissage', 'bouteille-verre']);
  assert.deepEqual(pieces('abondance'), ['portefeuille-hafidha', 'carte-million-dollar', 'billet-cash', 'decor-abondance', 'collier-cle', 'bracelet-bazi', 'pieces-feng-shui', 'grenouille-fortune']);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (p) => readFile(path.join(root, 'dist', p, 'index.html'), 'utf8');
  const checks = [
    // The build sets a no-break space before French colons.
    ['products/bouteille-verre', ['Cette bouteille réunit deux dimensions complémentaires\u00a0:', '1. La dimension énergétique', 'Elle intègre des symboles, des affirmations positives ainsi que des versets du Coran.', 'votre fille ou votre fils est invité(e) à développer progressivement de nouveaux schémas de pensée', 'Car la réussite de nos enfants ne repose pas uniquement sur les connaissances, mais aussi sur la confiance en soi, l’encouragement et un environnement positif.']],
    ['ar/products/bouteille-verre', ['تجمع هذه القارورة بين بُعدين متكاملين:', 'الأول: البُعد الطاقي', 'وقد استلهمتُ جزءا من فكرتها من الأبحاث العلمية حول تأثير الكلمات والرموز في بلورات الماء.', 'الثاني: بُعد البرمجة الذهنية واللاوعي', 'لأن نجاح أبنائنا لا يحتاج إلى المعرفة وحدها، بل يحتاج أيضاً إلى الثقة بالنفس، والتحفيز، والبيئة الإيجابية.']],
    ['products/collier-cle', ['Lorsque l’on comprend que tout est énergie, et que les symboles peuvent générer des fréquences subtiles et interagir avec notre inconscient', 'La clé est un symbole profondément associé à la chance, à l’ouverture des portes et à la facilitation des choses, avec la permission de Dieu.', '<legend>Longueur</legend>', 'Collier standard', 'Collier long']],
    ['ar/products/collier-cle', ['عندما نعلم أن كل شيء طاقة و أن الرموز تُحدث ترددات لاواعية و تفاعلا خفيا مع اللاوعي نعرف أن وجود قلادة المفتاح في هذا الموقع ليس اعتباطيا فهي رمز يرتبط بمعاني الحظ و التسهيل بإذن الله و يتم تدعيم ذلك بالشحن الطاقي من خلال ريكي المال.', '<legend>الطول</legend>', 'قلادة عادية', 'قلادة طويلة']],
    ['products/pieces-feng-shui', ['<h1>Pièces chinoises Feng Shui</h1>', '45 TND']],
    ['ar/products/pieces-feng-shui', ['<h1>قطع نقدية صينية للفنج شوي</h1>', 'منتجات الفنج شوي']]
  ];
  for (const [file, texts] of checks) {
    const html = await page(file);
    for (const text of texts) assert.ok(html.includes(text), file + ': ' + text);
    // The gallery says its photos are staged scenes (the bottle's single photo: "La photo est une mise en scène…").
    assert.match(html, file.startsWith('ar/') ? /(الصور مشاهد مُعَدّة|الصورة مشهد مُعَدّ) انطلاقًا من صور رايدا\./ : /(Les photos sont des mises en scène créées|La photo est une mise en scène créée) à partir des photos de Rayda\./, file);
  }
});
test("the money frog and the love trophy: her prices, her texts in both languages, a scene and ChatGPT photos, her collections", async () => {
  const { priceLabel, priceLabelAr } = await import('../src/commerce-core.js');
  const byId = (id) => catalog.products.find((p) => p.id === id);
  const frog = byId('grenouille-fortune'), trophy = byId('trophee-amour');
  assert.equal(priceLabel(frog), '80 TND');
  assert.equal(priceLabelAr(frog), '80 د.ت');
  assert.equal(priceLabel(trophy), '115 TND');
  for (const p of [frog, trophy]) {
    assert.equal(p.custom, false, p.id);
    // A CreateUGC scene first (the cover), then ChatGPT photos made from her photos (20 November).
    assert.ok(p.images[0].src.endsWith('/organized/' + p.id + '-ugc.jpg'), p.id);
    assert.equal(p.coverImageIndex, 0, p.id);
    assert.ok(p.images.slice(1).every((image) => new RegExp('/organized/' + p.id + '-ai-[a-z]+\\.jpg$').test(image.src)), p.id);
    assert.ok(catalog.collections.find((c) => c.slug === 'objets-dores').productIds.includes(p.id), p.id);
  }
  assert.deepEqual([frog.images.length, trophy.images.length], [4, 3]);
  assert.match(trophy.images[0].alt, /« الله الجامع »/);
  // The frog joins her abundance collection; her love collection ("مجموعة الحب") opens with the trophy.
  const pieces = (slug) => [...catalog.paths.find((p) => p.slug === slug).productIds];
  assert.ok(pieces('abondance').includes('grenouille-fortune'));
  assert.deepEqual(pieces('amour'), ['trophee-amour', 'bouteille-amour', 'porte-cles-amour', 'bracelet-amour']);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (p) => readFile(path.join(root, 'dist', p, 'index.html'), 'utf8');
  const checks = [
    // The build sets a no-break space before French colons and question marks, and inside « ».
    ['products/grenouille-fortune', ['<h1>Grenouille de la fortune</h1>', '80 TND', 'grenouille à trois pattes, est l’un des symboles les plus emblématiques de richesse et d’abondance', 'avec une pièce d’or dans la bouche, symbole de chance et de prospérité', 'Elle vous est proposée chargée en Reiki de l’Argent.', 'Matière : résine et pièce en métal', 'Dimensions : 4,5 × 4 cm']],
    ['ar/products/grenouille-fortune', ['<h1>ضفدع المال</h1>', '80 د.ت', 'يعدّ ضفدع المال (المعروف أيضاً بـ &quot;تشان تشو&quot; أو الضفدع ذو الثلاثة أرجل) من أشهر رموز الثروة والوفرة في فلسفة الفنج شوي الصينية.', 'ويحمل في فمه عملة ذهبية ترمز الحظ السعيد وتدفق المال إلى المنزل أو مكان العمل.', 'يأتيكم مشحونا بريكي المال', 'الأبعاد: 4,5 سنتمتر × 4 سنتمتر']],
    ['products/trophee-amour', ['<h1>Trophée d’Amour</h1>', '115 TND', 'une pièce décorative conçue avec soin pour devenir un véritable ancrage visuel et spirituel', 'La programmation positive du subconscient', 'Vous pouvez également l’utiliser même si vous n’êtes pas encore mariée', 'des Beaux Noms d’Allah', '<li><p>Il apporte une touche décorative raffinée et une atmosphère chaleureuse, empreinte de spiritualité, à votre chambre ou à votre espace de vie.</p></li>']],
    ['ar/products/trophee-amour', ['<h1>رمز الحب</h1>', '115 د.ت', 'أقدم لك «رمز الحب»، وهو قطعة فنية مصممة بعناية لتعمل كمرساة بصرية وروحية تدعم توازنك العاطفي وتجذب إليك طاقة الاستقرار.', 'بوابتك نحو علاقة يسودها الحب الدائم والمودة والرحمة', 'علما بأنك يمكن أن تستعمليه حتى ان لم تكوني متزوجة لأنه مصمم ليساعدك على التخلص من جزء من البلوكات التي تمنع ارتباطك', '<li><p>يضفي لمسة جمالية وروحانية دافئة على غرفة النوم أو مساحة المعيشة.</p></li>', 'اجعل من منزلك مساحة تنبض بالحب والسكينة. اطلب «رمز الحب» الخاص بك اليوم وابدأ رحلة جديدة من التناغم العاطفي والروحي.']]
  ];
  for (const [file, texts] of checks) {
    const html = await page(file);
    for (const text of texts) assert.ok(html.includes(text), file + ': ' + text);
    // A plain point (no lead words) never prints an empty or "undefined" lead.
    assert.doesNotMatch(html, /<b>undefined<\/b>|<b><\/b>/, file);
    // The gallery says its photos are staged scenes made from Rayda's photos, and keeps its arrows (several photos).
    assert.match(html, file.startsWith('ar/') ? /الصور مشاهد مُعَدّة انطلاقًا من صور رايدا\./ : /Les photos sont des mises en scène créées à partir des photos de Rayda\./, file);
    assert.doesNotMatch(html, /s-gallery-single/, file);
  }
  // A piece with a single photo (the glass bottle and the Fleur de Vie car pendant, each with its scene only) shows no
  // arrows, counter or thumbnails.
  for (const file of ['products/bouteille-verre', 'ar/products/bouteille-verre', 'products/pendentif-voiture-fleur', 'ar/products/pendentif-voiture-fleur']) {
    assert.match(await page(file), /class="s-gallery s-gallery-single"/, file);
  }
  // Her love collection by her name, opening with the trophy, in both languages (the love bottle and the Amour keyring
  // joined it on 21 November).
  for (const [file, h1] of [['parcours/amour', 'Amour'], ['ar/parcours/amour', 'الحب']]) {
    const html = await page(file);
    assert.ok(html.includes('<h1>' + h1 + '</h1>'), file);
    assert.deepEqual([...html.matchAll(/data-product-card="([^"]+)"/g)].map((m) => m[1]), ['trophee-amour', 'bouteille-amour', 'porte-cles-amour', 'bracelet-amour'], file);
  }
});
test("the love bottle and the four energy keyrings: her prices, her texts word for word, a scene and ChatGPT photos; her new BaZi and learning pieces", async () => {
  const { priceLabel, priceLabelAr } = await import('../src/commerce-core.js');
  const { productTexts } = await import('../src/product-texts.mjs');
  const { productPitch } = await import('../src/product-pitch.mjs');
  const { productsAr } = await import('../src/catalog-ar.mjs');
  const byId = (id) => catalog.products.find((p) => p.id === id);
  const files = (p) => [...p.images].map((image) => image.src.split('/').pop());
  // The love bottle ("قارورة الحب"): glass, one litre, 55 TND, her text in both languages; a scene and two ChatGPT
  // photos, with her real print laid onto the bottle from her photos.
  const bottle = byId('bouteille-amour');
  assert.equal(priceLabel(bottle), '55 TND');
  assert.equal(priceLabelAr(bottle), '55 د.ت');
  assert.equal(bottle.custom, false);
  assert.deepEqual(files(bottle), ['bouteille-amour-ugc.jpg', 'bouteille-amour-ai-chevet.jpg', 'bouteille-amour-ai-table.jpg']);
  assert.ok(bottle.details.includes('Matière : verre') && bottle.details.includes('Contenance : 1 litre'));
  assert.ok(productsAr['bouteille-amour'].details.includes('المادة: بلور') && productsAr['bouteille-amour'].details.includes('السعة: لتر'));
  assert.deepEqual(productTexts['bouteille-amour'].fr.sections.map((section) => section.title), ['1. La programmation du subconscient', '2. La dynamisation énergétique de l’eau']);
  assert.equal(productTexts['bouteille-amour'].ar.intro.length, 2);
  // The four keyrings, 30 TND each: her own sentence is the description and the line on the page, in both languages,
  // and the verses written on each are in its details.
  const keyrings = {
    'porte-cles-amour': ['حامل مفاتيح مشحون يبرمج اللاوعي على المودة و الرحمة و علاقة الحب الدائمة', ['وجعل بينكم مودة ورحمة']],
    'porte-cles-chance': ['حامل مفاتيح مشحون يبرمج اللاوعي على الحظ و التسهيل', ['إنا فتحنا لك فتحا مبينا', 'وما يلقاها إلا ذو حظ عظيم']],
    'porte-cles-voyage': ['حامل مفاتيح مشحون يبرمج اللاوعي على تسهيل السفر', ['وقال اركبوا فيها بسم الله مجراها ومرساها', 'هو الذي جعل لكم الأرض ذلولا فامشوا في مناكبها']],
    'porte-cles-protection': ['حامل مفاتيح مشحون يبرمج اللاوعي على الحماية من الطاقات السلبية و التدرع الطاقي', ['فالله خير حافظا', 'وهو على كل شيء قدير']]
  };
  for (const [id, [ar, verses]] of Object.entries(keyrings)) {
    const k = byId(id);
    assert.equal(priceLabel(k), '30 TND', id);
    assert.equal(priceLabelAr(k), '30 د.ت', id);
    assert.equal(k.custom, false, id);
    assert.deepEqual(files(k), [id + '-ugc.jpg', id + '-ai-main.jpg', id + '-ai-lin.jpg'], id);
    assert.equal(productsAr[id].description, ar, id);
    assert.equal(productPitch[id].ar, ar, id);
    assert.equal(productPitch[id].fr, k.description, id);
    for (const verse of verses) {
      assert.ok(k.details.some((line) => line.includes('« ' + verse + ' »')), id + ': ' + verse);
      assert.ok(productsAr[id].details.some((line) => line.includes('«' + verse + '»')), id + ' (ar): ' + verse);
    }
  }
  // They join the keyring collection; her love collection has the bottle and the Amour keyring after the trophy.
  assert.deepEqual([...catalog.collections.find((c) => c.slug === 'porte-cles').productIds], ['porte-cles-pierre', ...Object.keys(keyrings)]);
  assert.deepEqual([...catalog.paths.find((p) => p.slug === 'amour').productIds], ['trophee-amour', 'bouteille-amour', 'porte-cles-amour', 'bracelet-amour']);
  // Her new pieces (21 November), all as ChatGPT photos made from her photos: the BaZi necklace opens with her new
  // necklace worn, then her three necklaces laid flat; eight more bracelets; her two learning necklaces.
  assert.deepEqual(files(byId('collier-bazi')), ['collier-bazi-ai-porte.jpg', 'collier-bazi-ai-lapis.jpg', 'collier-bazi-ai-rose.jpg', 'collier-bazi-ai-tourmaline.jpg']);
  assert.deepEqual(files(byId('bracelet-bazi')).slice(-8), [...'abcdefgh'].map((l) => 'bracelet-bazi-ai-modele-' + l + '.jpg'));
  assert.deepEqual(files(byId('accessoires-apprentissage')).slice(-2), ['accessoires-apprentissage-ai-cordon-carnet.jpg', 'accessoires-apprentissage-ai-chaine-carnet.jpg']);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (p) => readFile(path.join(root, 'dist', p, 'index.html'), 'utf8');
  const checks = [
    ['products/bouteille-amour', ['<h1>Bouteille de l’Amour</h1>', '55 TND', '1 litre', '1. La programmation du subconscient', 'Elle vise à programmer le subconscient autour des valeurs de l’amour, de la tendresse, de la bienveillance et d’une belle harmonie au sein du couple.', 'Les personnes non mariées peuvent également l’utiliser.', '2. La dynamisation énergétique de l’eau', 'sont destinés à charger le noyau de l’eau en énergie.', 'qui accompagne votre démarche de mieux-être et vous aide à cultiver une fréquence intérieure en résonance avec l’amour, la tendresse et la miséricorde.']],
    ['ar/products/bouteille-amour', ['<h1>قارورة الحب</h1>', '55 د.ت', '1- برمجة اللاوعي على المودة و الرحمة و على العلاقة الجميلة بين الزوجين', 'علما ان غير المتزوجين يمكن أن يستعملوها', '2- شحن نواة الماء بطاقة القرآن الكريم و أسماء الله الحسنى و الرموز الطاقية', 'تساعدك على التشافي و على أن تكون على تردد الحب و المودة و الرحمة']]
  ];
  for (const [id, [ar]] of Object.entries(keyrings)) {
    checks.push(['products/' + id, ['<h1>' + byId(id).name + '</h1>', '30 TND', byId(id).description]]);
    checks.push(['ar/products/' + id, ['<h1>' + productsAr[id].name + '</h1>', '30 د.ت', ar]]);
  }
  for (const [file, texts] of checks) {
    const html = await page(file);
    for (const text of texts) assert.ok(html.includes(text), file + ': ' + text);
    // The gallery says its photos are staged scenes made from her photos, and keeps its arrows (three photos).
    assert.match(html, file.startsWith('ar/') ? /الصور مشاهد مُعَدّة انطلاقًا من صور رايدا\./ : /Les photos sont des mises en scène créées à partir des photos de Rayda\./, file);
    assert.doesNotMatch(html, /s-gallery-single/, file);
  }
  // Personalised pieces add that the buyer's piece can differ from the examples.
  assert.match(await page('products/collier-bazi'), /Les photos sont des mises en scène créées à partir des photos de Rayda\. Votre pièce est composée pour vous/);
  assert.match(await page('ar/products/collier-bazi'), /الصور مشاهد مُعَدّة انطلاقًا من صور رايدا\. تُركَّب قطعتكم/);
  assert.match(await page('products/accessoires-apprentissage'), /Les photos sont des mises en scène créées à partir des photos de Rayda\. Votre pièce est préparée pour vous/);
  // The Accompagnement page shows the new necklace worn, not the earlier example photo.
  for (const file of ['accompagnement', 'ar/accompagnement']) {
    const html = await page(file);
    assert.ok(html.includes('/assets/products/organized/collier-bazi-ai-porte.jpg'), file);
    assert.doesNotMatch(html, /collier-bazi-01\.jpg/, file);
  }
  // The keyring pages show the four new keyrings after the stone keyring, in French and in Arabic.
  for (const file of ['collections/porte-cles', 'ar/collections/porte-cles']) {
    const cards = [...(await page(file)).matchAll(/data-product-card="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(cards, ['porte-cles-pierre', ...Object.keys(keyrings)], file);
  }
});
test("eight groups that show every piece, one photo of each group's pieces together, and a header whose controls read as buttons (21 November 2026)", async () => {
  const { shopGroups } = await import('../src/shop-pages.mjs');
  // Every one of the 25 pieces is in one of the eight groups the home page, the Boutique, the header panel and the menu show.
  assert.deepEqual(shopGroups.map((g) => g.slug), ['bracelets', 'colliers', 'porte-cles', 'portefeuilles', 'objets-dores', 'bouteilles', 'voiture', 'livres']);
  const grouped = new Set(shopGroups.flatMap((g) => g.product ? [g.product] : [...catalog.collections.find((c) => c.slug === g.slug).productIds]));
  assert.deepEqual([...catalog.products.filter((p) => !grouped.has(p.id)).map((p) => p.id)], []);
  assert.deepEqual([...catalog.collections.find((c) => c.slug === 'bouteilles').productIds], ['bouteille-verre', 'bouteille-amour']);
  assert.deepEqual([...catalog.collections.find((c) => c.slug === 'portefeuilles').productIds], ['portefeuille-hafidha', 'carte-million-dollar', 'billet-cash']);
  assert.ok(!catalog.collections.find((c) => c.slug === 'objets-dores').productIds.includes('carte-million-dollar'));
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  // Each card names its group and says what is inside (on the Boutique; on the homepage since 15 December 2026, evening,
  // each group is a filter of the shop's row, with its photo and its name); the photos are labelled as scenes made from
  // Rayda's photos.
  const shop = await page('collections/all');
  for (const g of shopGroups) assert.ok(shop.includes(`<h3>${g.name}</h3><p>${g.inside}</p>`), g.slug);
  const shopAr = await page('ar/boutique');
  for (const g of shopGroups) assert.ok(shopAr.includes(`<h3>${g.nameAr}</h3><p>${g.insideAr}</p>`), g.slug);
  const home = await page('');
  const homeAr = await page('ar');
  for (const [html, name] of [[home, 'name'], [homeAr, 'nameAr']]) {
    for (const g of shopGroups) assert.ok(html.includes(`data-filter="${g.slug}" aria-pressed="false"><img src="/assets/categories/240/groupe-${g.slug}.webp" alt="" width="240" height="240" loading="lazy" decoding="async" /><span>${g[name]}</span>`), g.slug);
  }
  assert.match(home, /Les photos sont des mises en scène créées à partir des photos de Rayda\./);
  assert.match(homeAr, /الصور مشاهد مُعَدّة انطلاقًا من صور رايدا\./);
  // The same header on every kind of page: each control has a visible word, Boutique opens the eight groups with
  // their photos, and the phone menu starts with the same eight groups.
  const fr = ['Réseaux', 'Boutique', 'Panier', 'Menu'];
  const ar = ['تابعونا', 'المتجر', 'سلتي', 'القائمة'];
  for (const [file, words] of [['', fr], ['collections/all', fr], ['collections/bouteilles', fr], ['products/carte-million-dollar', fr], ['checkout', fr], ['parcours/etudes', fr], ['ar', ar], ['ar/boutique', ar], ['ar/products/bouteille-amour', ar], ['ar/checkout', ar]]) {
    const html = await page(file);
    const header = html.match(/<header class="g-header">([\s\S]*?)<\/header>/)[1];
    for (const word of words) assert.ok(header.includes(`<span class="g-control-word">${word}</span>`) || header.includes(`<b class="g-control-word">${word}</b>`), file + ' ' + word);
    assert.ok(header.includes('<button class="g-shop-toggle" type="button" data-shop-toggle aria-expanded="false" aria-controls="g-shop-panel">'), file);
    assert.match(header, /<nav class="g-shop-panel" id="g-shop-panel" aria-label="[^"]+" data-shop-panel hidden>/, file);
    const tiles = [...header.matchAll(/<a class="g-shop-group" href="([^"]+)"><span class="g-shop-group-photo"><img src="([^"]+)"/g)];
    assert.deepEqual(tiles.map((m) => m[1]), shopGroups.map((g) => (file.startsWith('ar') ? '/ar' : '') + (g.product ? '/products/' + g.product + '/' : '/collections/' + g.slug + '/')), file);
    for (const [, , src] of tiles) await access(path.join(root, 'dist', src));
    assert.ok(header.includes(file.startsWith('ar') ? '<a class="g-shop-panel-all" href="/ar/boutique/">' : '<a class="g-shop-panel-all" href="/collections/all/">'), file);
    const menu = html.match(/<dialog class="g-menu"[\s\S]*?<\/dialog>/)[0];
    assert.equal((menu.match(/<a href="[^"]+"><img src="\/assets\/categories\/240\/groupe-/g) || []).length, 8, file);
    assert.ok(html.includes('<link rel="stylesheet" href="/header.css" />') && html.includes('<script defer src="/src/header.js"></script>'), file);
  }
  await access(path.join(root, 'dist/header.css'));
  await access(path.join(root, 'dist/src/header.js'));
});

test("coaching: slots come from Rayda's hours; a request books nothing; the first payment Rayda confirms takes the time (15 December 2026)", async () => {
  const C = await import('../src/coaching-core.js');
  const now = Date.UTC(2026, 10, 30, 8, 0); // Monday 30 November 2026, 09:00 in Tunis
  // Rayda's session since 15 December 2026 (night): 1 h 30, at 110 TND since 17 December 2026 (100 before). Settings saved before then, with the two
  // earlier lengths and no 1 h 30, take it instead; the price she sets for it stays hers.
  assert.deepEqual(C.DEFAULT_COACHING.sessions, [{ minutes: 90, price: 110, enabled: true }]); // 110 TND since 17 December 2026
  assert.deepEqual(C.currentSessions([{ minutes: 30, price: 60, enabled: true }, { minutes: 60, price: 100, enabled: true }]), [{ minutes: 90, price: 110, enabled: true }]);
  assert.deepEqual(C.currentSessions([{ minutes: 90, price: 120, enabled: true }]), [{ minutes: 90, price: 120, enabled: true }]);
  assert.deepEqual(C.currentSessions(undefined), [{ minutes: 90, price: 110, enabled: true }]);
  const oldSaved = Object.assign({}, C.DEFAULT_COACHING, { sessions: [{ minutes: 30, price: 60, enabled: true }, { minutes: 60, price: 100, enabled: true }] });
  const at = Date.UTC(2026, 10, 30, 8, 0);
  assert.equal(C.createRequest(oldSaved, [], { minutes: 60, date: '2026-12-03', start: '10:00' }, at, 'old').reason, 'session', 'the earlier lengths are no longer offered');
  const ninety = C.createRequest(oldSaved, [], { minutes: 90, date: '2026-12-03', start: '10:00' }, at, 'new');
  assert.ok(ninety.ok); assert.equal(ninety.booking.price, 110); assert.equal(ninety.booking.end, '11:30'); // the default session's price
  // The rules below are checked with the earlier lengths too, beside Rayda's 1 h 30.
  const s = Object.assign({}, C.DEFAULT_COACHING, { exceptions: [{ date: '2026-12-02', closed: true }], sessions: [{ minutes: 30, price: null, enabled: true }, { minutes: 60, price: null, enabled: true }, { minutes: 90, price: 100, enabled: true }] });
  assert.deepEqual(C.tunisNow(now), { date: '2026-11-30', minutes: 540 });
  // Thursday: 10:00-12:30 and 15:00-18:00, one-hour sessions every 30 minutes; the next two days are too close (48 hours'
  // notice by default, and never under 25: the Wafa Cash payment must reach Rayda 24 hours before).
  assert.equal(C.PAY_BEFORE_HOURS, 24);
  assert.deepEqual(C.daySlots(s, [], '2026-12-03', 60, now).map((x) => x.start), ['10:00', '10:30', '11:00', '11:30', '15:00', '15:30', '16:00', '16:30', '17:00']);
  assert.deepEqual(C.daySlots(s, [], '2026-12-01', 60, now).map((x) => x.start), []);
  assert.equal(C.daysOverview(s, [], 30, now)[0].status, 'soon');
  assert.equal(C.daysOverview(s, [], 30, now).find((d) => d.date === '2026-12-02').status, 'closed');
  assert.equal(C.daysOverview(s, [], 30, now).find((d) => d.date === '2026-12-06').status, 'closed'); // Sunday
  // A request: nothing taken, a deadline 24 hours before, lapsing after it.
  const asked = C.createRequest(s, [], { minutes: 60, date: '2026-12-03', start: '10:30', client: { name: 'A' } }, now, 'b1');
  assert.ok(asked.ok);
  assert.equal(asked.booking.status, 'requested');
  assert.equal(asked.booking.payBy, asked.booking.startMs - 24 * 3600000);
  const taken = (bookings, at) => C.daySlots(s, bookings, '2026-12-03', 30, at).filter((x) => x.status === 'taken').map((x) => x.start);
  assert.deepEqual(taken(asked.bookings, now), [], 'a request takes no time');
  assert.equal(C.bookingState(asked.booking, asked.booking.payBy + 1), 'expired');
  const second = C.createRequest(s, asked.bookings, { minutes: 30, date: '2026-12-03', start: '11:00', client: { name: 'B' } }, now + 1000, 'b2');
  assert.ok(second.ok, 'another person may ask for an overlapping time');
  // B pays first: B's time is taken, and A's request (asked earlier, overlapping) is returned to be cancelled.
  const paid = C.confirmRequest(s, second.bookings, 'b2', { method: 'wafacash' }, now + 5 * 60000);
  assert.ok(paid.ok);
  assert.equal(C.bookingState(paid.booking, now + 1e9), 'confirmed');
  assert.deepEqual(paid.rivals.map((b) => b.id), ['b1']);
  assert.deepEqual(taken(paid.bookings, now + 30 * 60000), ['11:00']);
  assert.deepEqual(C.confirmRequest(s, paid.bookings, 'b2', {}, now).rivals, [], 'confirming twice changes nothing');
  assert.equal(C.confirmRequest(s, paid.bookings, 'b1', {}, now + 6 * 60000).reason, 'taken');
  // Rayda cancels: the time is free again. A pause between sessions widens what a session blocks.
  assert.deepEqual(taken(C.cancelBooking(paid.bookings, 'b2', 'rayda', now).bookings, now), []);
  const paused = Object.assign({}, s, { bufferMinutes: 30 });
  assert.deepEqual(C.daySlots(paused, paid.bookings, '2026-12-03', 30, now).filter((x) => x.status === 'taken').map((x) => x.start), ['10:30', '11:00', '11:30']);
  // A session Rayda switched off cannot be asked for, nor can a time outside her hours.
  const offline = Object.assign({}, s, { sessions: [{ minutes: 30, price: 80, enabled: true }, { minutes: 60, price: 140, enabled: false }, { minutes: 90, price: 100, enabled: true }] });
  assert.equal(C.createRequest(offline, [], { minutes: 60, date: '2026-12-03', start: '10:00' }, now, 'x').reason, 'session');
  assert.equal(C.createRequest(s, [], { minutes: 30, date: '2026-12-03', start: '13:00' }, now, 'x').reason, 'closed');
  assert.equal(C.createRequest(offline, [], { minutes: 30, date: '2026-12-03', start: '10:00' }, now, 'x').booking.price, 80);
  assert.match(C.icsFor(paid.booking, 'Séance', ''), /DTSTART:20261203T100000Z\r\nDTEND:20261203T103000Z/);
});

test("coaching and Formations pages in both languages, linked from every page, with the logic's words and no promises (24 November 2026)", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  // Sessions are paid by Wafa Cash and confirmed by Rayda (15 December 2026): the site holds no payment mode.
  assert.equal(configContext.window.STORE_CONFIG.checkoutMode, 'base44');
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  for (const [prefix, coaching, formations] of [['', 'Coaching', 'Séance vidéo'], ['ar/', 'الكوتشينغ', 'جلسة بالفيديو']]) {
    for (const file of ['', 'contact', 'products/cle-de-vie', 'coaching', 'formations']) {
      const html = await page(prefix + file);
      assert.ok(html.includes(`<a href="/${prefix}coaching/">${coaching}</a><a href="/${prefix}formations/">${formations}</a>`), prefix + file);
    }
    const book = await page(prefix + 'coaching');
    assert.match(book, /data-coaching="book"/);
    // One question at a time (24 November 2026, night): five steps, only the first showing, a button to go on from
    // each of the first four, a way back from the last four, a dot per step, and one submit at the end.
    assert.equal((book.match(/<section class="c-panel" data-panel="[1-5]"/g) || []).length, 5);
    assert.equal((book.match(/data-panel="[2-5]" hidden/g) || []).length, 4);
    assert.equal((book.match(/ data-next>/g) || []).length, 4);
    assert.equal((book.match(/ data-back>/g) || []).length, 4);
    assert.equal((book.match(/<li data-dot="[1-5]"/g) || []).length, 5);
    assert.equal((book.match(/type="submit"/g) || []).length, 1);
    // Since 15 December 2026 (night): one session, 1 h 30, 110 TND by default since 17 December (the page shows the price Rayda set).
    assert.equal((book.match(/<input type="radio" name="minutes" value="\d+"/g) || []).length, 1);
    assert.ok(book.includes('<input type="radio" name="minutes" value="90" checked />'));
    assert.doesNotMatch(book, /30 minutes|d’une heure,|30 دقيقة|أو ساعة/);
    for (const field of ['name="name"', 'name="phone" type="tel"', 'name="email" type="email"']) assert.match(book, new RegExp(field + '[^>]*required'), field);
    assert.match(book, /data-coaching-preview hidden/);
    assert.match(book, /<script type="module" src="\/src\/coaching\.js"><\/script>/);
    assert.match(await page(prefix + 'coaching/paiement'), /data-coaching="pay"/);
    assert.match(await page(prefix + 'coaching/confirmation'), /data-coaching="done"/);
    const courses = await page(prefix + 'formations');
    assert.equal((courses.match(/class="c-course"/g) || []).length, 4);
    // Since 30 December 2026, Rayda's first session in video takes the preview's place: what it is, then two ways, both folded.
    assert.match(courses, new RegExp('<section class="c-player-section" id="seance" data-session-offer="objectifs" data-page="/' + prefix + 'formations/charger-vos-objectifs/">'));
    assert.match(courses, prefix ? /<a class="c-soon c-soon-large" href="#seance">جلسة متاحة الآن<\/a>/ : /<a class="c-soon c-soon-large" href="#seance">Séance disponible<\/a>/);
    for (const way of ['buy', 'code']) { assert.match(courses, new RegExp('data-session-way="' + way + '"[^>]* aria-expanded="false"')); assert.match(courses, new RegExp('data-session-panel="' + way + '" hidden>')); }
    for (const field of ['name="name"', 'name="phone" type="tel"', 'name="phoneConfirm" type="tel"', 'name="wafa" type="checkbox"']) assert.match(courses, new RegExp(field + '[^>]*required'), field);
    assert.match(courses, /<b data-wafa-name[^>]*>Raida Ghrab<\/b>/); assert.doesNotMatch(courses, /<video/, 'the film is on its own page only');
    assert.doesNotMatch(courses, /wa\.me/); assert.match(courses, new RegExp('href="/' + prefix + 'contact/\\?formations=1"'));
    // « it's not a course, it's just Jalsa » (Aymen, 30 December 2026): no page calls it a « formation » or a « دورة ».
    for (const html of [courses, await page(prefix.replace(/\/$/, '')), await page(prefix + 'formations/charger-vos-objectifs')]) {
      const words = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/href="[^"]*"/g, '').replace(/data-page="[^"]*"/g, '');
      assert.doesNotMatch(words, /(?<![Ii]n|[Tt]rans)[Ff]ormations?\b|FORMATIONS?|دورات|دورة|الدور/);
    }
    // On the homepage, the courses' card shows that session, with its picture, and leads to it (30 December 2026).
    const home = await page(prefix.replace(/\/$/, '')), offers = home.slice(home.indexOf('<section class="c-offers h-chapter" id="coaching"'), home.indexOf('id="rayda"'));
    assert.ok(offers.includes('<h3>' + (prefix ? 'جلسة شحن الأهداف' : 'Charger vos objectifs.') + '</h3>') && offers.includes('<span class="c-soon">' + (prefix ? 'متاحة الآن' : 'Disponible') + '</span>'));
    assert.equal(offers.split('href="/' + prefix + 'formations/#seance"').length, 3, 'the picture and the button'); assert.ok(offers.includes('src="/assets/seances/objectifs-1280.webp"'));
    assert.doesNotMatch(offers, /Bientôt|BIENTÔT|قريبً?ا/, 'nothing there is « bientôt » any more');
    assert.match(await page(prefix + 'accompagnement'), /<section class="c-banner">/);
  }
  const fr = await page('coaching');
  assert.ok(fr.includes('Après votre demande, payez par Wafa Cash au moins 24 heures avant la séance.'));
  assert.ok(fr.includes('le premier paiement confirmé par Rayda le réserve'));
  assert.ok((await page('ar/coaching')).includes('ادفعوا عبر وفا كاش قبل الجلسة بـ24 ساعة على الأقل'));
  for (const file of ['coaching', 'ar/coaching']) assert.doesNotMatch(await page(file), /Konnect|paiement en ligne|الدفع عبر الإنترنت/, file);
  assert.ok(fr.includes('ne garantit aucun résultat particulier'));
  assert.ok((await page('formations')).includes('elles ne garantissent aucun résultat, financier ou autre.'));
  assert.ok((await page('ar/formations')).includes('ولا تضمن أي نتيجة، مالية أو غيرها.'));
  for (const file of ['coaching', 'ar/coaching', 'formations', 'ar/formations']) assert.doesNotMatch(await page(file), /Rayda vous appelle|Rayda vous recontacte|تتصل بكم رايد|رايدة/, file);
  const js = await readFile(path.join(root, 'src/coaching.js'), 'utf8');
  assert.ok(js.includes('Nous vous contactons avant la séance') && js.includes('يقع الاتصال بكم قبل الجلسة'));
  for (const file of ['coaching.css', 'src/coaching.js', 'src/coaching-core.js', 'src/coaching-store.js', 'src/admin-coaching.js', 'src/courses-data.js']) await access(path.join(root, 'dist', file));
  // The admin: Rayda's hours, days off, prices, rules, bookings and the weekly confirmation; and her courses.
  const admin = await readFile(path.join(root, 'dist/admin/coaching/index.html'), 'utf8');
  for (const hook of ['data-week', 'data-bookings-table', 'data-weekly-form', 'data-exception-form', 'data-sessions-form', 'data-rules-form', 'data-week-confirm', 'name="confirmWeeks"']) assert.ok(admin.includes(hook), hook);
  assert.match(admin, /<script type="module" src="\/src\/admin-coaching\.js"><\/script>/);
  assert.match(await readFile(path.join(root, 'dist/admin/formations/index.html'), 'utf8'), /data-add-course-form/);
  assert.match(await readFile(path.join(root, 'dist/admin/index.html'), 'utf8'), /href="\/admin\/coaching\/"/);
});

test("a session in video: overview and purchase on the Formations page, the film behind its password on a page of its own (30 December 2026)", async () => {
  const { sessions, sessionProducts } = await import('../src/sessions.mjs');
  const { sessionRoute } = await import('../src/session-pages.mjs');
  assert.deepEqual(sessions.map((s) => s.id), ['objectifs']);
  // Sold by the server only, at the price set in the admin: not one of the shop's pieces, and no price written here.
  for (const p of sessionProducts) { assert.ok(!catalog.products.some((x) => x.id === p.id)); assert.deepEqual([p.price, p.options.format.join()], [null, 'Vidéo']); }
  for (const session of sessions) {
    for (const width of [720, 1280]) await access(path.join(root, session.cover.slice(1) + '-' + width + '.webp'));
    assert.match(session.file, /^[\w .()-]+\.mp4$/, 'a file name every phone and computer takes');
    // Who should not listen to it: said on the session's own page, before it plays, in both languages.
    assert.ok(session.fr.before.some((line) => line.includes('enceinte')) && session.ar.before.some((line) => line.includes('الحامل')));
    assert.equal(session.fr.points.length, session.ar.points.length);
  }
  // Rayda's own text, word for word, and nothing else about the session on its presentation (1 January 2027).
  const hers = ['هذه الجلسة تهدف إلى:', 'تنظيف ذاكرة المال و جزء هام من كارما المال لديك', 'تنظيف طاقتك و جزء من البلوكات التي تمنع تجلي أهدافك', 'تساعدك على رفع ذبذباتك و جعلها تتناسب مع طاقة أهدافك', 'تشحن أهدافك بالطاقة و هذا يساعد على تسريع تجليها بإذن الله'];
  assert.deepEqual([sessions[0].ar.about, ...sessions[0].ar.points], hers); assert.equal(sessions[0].ar.card, hers[4], 'the homepage says one of her lines');
  const js = await readFile(path.join(root, 'src/session.js'), 'utf8');
  // A download link starts with https:// (motion.js fetches « /… » links ahead when a pointer comes near).
  assert.match(js, /const address = \(n, more = ''\) => location\.origin \+ ways\[n\]/);
  // Meta is told the session and the total, as for the shop's pieces, and nothing typed.
  const told = [...js.matchAll(/tellMeta\('(\w+)', (\{[^\n]*?\})(?:, [^\n]*)?\);/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(told.map(([event]) => event).sort(), ['Purchase', 'ViewContent']);
  for (const [event, data] of told) assert.doesNotMatch(data, /client|field|name:|phone|code|pass/i, event);
  assert.ok(js.includes('const EUR_PER_TND = 0.3;') && !js.includes("currency: 'TND'"));
  // Downloads are page changes for the browser: without this flag the 404 page would answer them, not the worker.
  const wrangler = JSON.parse(await readFile(path.join(root, 'base44/site-worker/wrangler.json'), 'utf8'));
  assert.deepEqual(wrangler.compatibility_flags, ['assets_navigation_has_no_effect']);
  assert.deepEqual([wrangler.main, wrangler.no_bundle, wrangler.assets.html_handling, wrangler.assets.not_found_handling], ['index.js', true, 'auto-trailing-slash', '404-page']);
  // The worker is one file, written from its sources.
  const worker = await readFile(path.join(root, 'base44/site-worker/index.js'), 'utf8');
  assert.ok(worker.includes((await readFile(path.join(root, 'base44/functions-src/_worker.js'), 'utf8')).trim()), 'run node scripts/build-functions.mjs');
  assert.ok(worker.includes((await readFile(path.join(root, 'base44/server/stream.js'), 'utf8')).replace(/^export\s+/gm, '').trim()), 'run node scripts/build-functions.mjs');
  assert.doesNotMatch(worker, /^import /m);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const [prefix, session] of ['', 'ar/'].flatMap((p) => sessions.map((s) => [p, s]))) {
    const html = await readFile(path.join(root, 'dist', prefix, sessionRoute(session), 'index.html'), 'utf8');
    assert.match(html, /<section class="c-player-section c-session-page" data-session="objectifs"[^>]* data-state="locked">/, 'closed as delivered');
    assert.match(html, /<video data-session-video playsinline preload="metadata" hidden><\/video>/); assert.match(html, /<div data-session-opened hidden>/);
    assert.match(html, /<input name="code"[^>]* disabled \/>/); assert.match(html, /<button class="g-button" type="submit" disabled>/);
    assert.match(html, /<script type="module" src="\/src\/session\.js"><\/script>/); assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
    assert.ok(html.includes('href="/' + prefix + 'formations/#seance"'), 'whoever has not bought it is led to the overview');
  }
  for (const [file, lang] of [['formations', 'fr'], ['ar/formations', 'ar']]) {
    const html = await readFile(path.join(root, 'dist', file, 'index.html'), 'utf8'), offer = html.match(/<section class="c-player-section" id="seance"[\s\S]*?<\/section>/)[0], s = sessions[0][lang];
    const said = offer.replace(/<form[\s\S]*?<\/form>/g, '').replace(/<div class="c-session-buy">[\s\S]*$/, '').match(/<(?:p|li|h2)\b[^>]*>[^<]+/g).map((text) => text.replace(/^<[^>]*>/, '').replace(/[\u00a0\u202f]/g, ' '));
    assert.deepEqual(said.slice(2), [s.about, ...s.points], file + ': after « available » and the title, only her text');
    assert.doesNotMatch(html.slice(html.indexOf('<main'), html.indexOf('</main>')), /الدارجة|arabe tunisien|35 دقيقة|35 minutes|grossesse|الحامل/, file);
  }
  const files = [];
  const walk = async (dir) => { for (const entry of await readdir(dir, { withFileTypes: true })) entry.isDirectory() ? await walk(path.join(dir, entry.name)) : files.push(entry.name); };
  await walk(path.join(root, 'dist'));
  assert.deepEqual(files.filter((name) => /\.(mp4|m4v|mov|webm)$/i.test(name)), [], 'no video among the public files');
  for (const file of ['src/session.js', 'src/admin-sessions.js', 'assets/seances/objectifs-720.webp', 'assets/seances/objectifs-1280.webp']) await access(path.join(root, 'dist', file));
  const admin = await readFile(path.join(root, 'dist/admin/formations/index.html'), 'utf8');
  for (const hook of ['data-session-panel="objectifs"', 'name="price" type="number"', 'name="code" required', 'type="file" name="film" accept="video/mp4,.mp4,.m4v"', 'data-session-progress hidden']) assert.ok(admin.includes(hook), hook);
  assert.match(admin, /<script type="module" src="\/src\/admin-sessions\.js"><\/script>/);
  assert.match(await readFile(path.join(root, 'dist/admin/orders/index.html'), 'utf8'), /src="\/src\/courses-data\.js"/, 'the orders know the sessions, to send their password');
});

test("the leaf moves: the same drawing taken apart, a curtain between pages, loaders and blooms, and reduced motion respected (24 November 2026)", async () => {
  const { leafArt } = await import('../src/leaf-art.mjs');
  const { leaf } = await import('../src/guidance-pages.mjs');
  const art = leafArt(leaf);
  const shapes = (svg) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(shapes(art), shapes(leaf), 'every shape of the locked drawing, unchanged');
  assert.equal((art.match(/class="lf-leaf"/g) || []).length, 10);
  assert.match(art, /class="lf-stem"[^>]*pathLength="1"/);
  const css = await readFile(path.join(root, 'leaf.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:/);
  const js = await readFile(path.join(root, 'src/leaf.js'), 'utf8');
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /pageshow/);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const file of ['dist/index.html', 'dist/ar/index.html', 'dist/coaching/index.html', 'dist/ar/formations/index.html', 'dist/checkout/index.html', 'dist/products/bracelet-bazi/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    assert.ok(html.includes('<div class="lf-curtain" aria-hidden="true"><svg class="lf-art"'), file);
    assert.ok(html.indexOf("sessionStorage.getItem('lf-nav')") < html.indexOf('<body'), file + ': the curtain is decided before the page paints');
    assert.ok(html.includes('<link rel="stylesheet" href="/leaf.css" />') && html.includes('<script defer src="/src/leaf.js"></script>'), file);
  }
  const commerce = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  assert.match(commerce, /IssolatejLeaf\.go\(checkout/);
  assert.match(commerce, /IssolatejLeaf\?\.bloom\(result\)/);
});
test("books come as a printed book or a PDF: the PDF is sent by email after payment, with no delivery fee or address (3 December 2026)", async () => {
  const core = await import('../src/commerce-core.js');
  const { priceLabel, priceLabelAr, normalizeSelection, selectionTotalWithDelivery, selectionTotalWithDeliveryAr, needsDelivery, hasDigital } = core;
  const excellence = catalog.products.find((p) => p.id === 'livre-excellence');
  const tajalliyati = catalog.products.find((p) => p.id === 'livre-tajalliyati-2027');
  assert.deepEqual([...tajalliyati.options.format], ['Livre imprimé', 'PDF']);
  assert.equal(excellence.options.format, undefined, 'no PDF of this book for now (Rayda, 16 December 2026)');
  // The printed book keeps its price; the PDF's price is still to confirm.
  assert.equal(priceLabel(excellence, 'Primaire', 'Livre imprimé'), '35 TND');
  assert.equal(priceLabel(excellence, 'Baccalauréat', 'Livre imprimé'), '45 TND');
  assert.equal(priceLabel(tajalliyati, '', 'Livre imprimé'), '60 TND');
  assert.equal(priceLabel(tajalliyati, '', 'PDF'), '50 TND'); // Rayda, 16 December: the PDF is 50 dinars
  // A book saved in a cart before formats existed is the printed book; other pieces have no format.
  const [old, wrong, other] = normalizeSelection([{ productId: 'livre-excellence', quantity: 1, variant: 'Primaire' }, { productId: 'livre-tajalliyati-2027', format: 'Kindle' }, { productId: 'cle-de-vie' }], catalog.products);
  assert.equal(old.format, ''); assert.equal(wrong.format, 'Livre imprimé'); assert.equal(other.format, ''); // the student book has no format any more
  const printed = { productId: 'livre-tajalliyati-2027', quantity: 1, format: 'Livre imprimé' };
  const pdf = { productId: 'livre-tajalliyati-2027', quantity: 1, format: 'PDF' };
  assert.equal(needsDelivery([pdf]), false); assert.equal(hasDigital([pdf]), true);
  assert.equal(needsDelivery([printed, pdf]), true); assert.equal(needsDelivery([{ productId: 'cle-de-vie', quantity: 1 }]), true);
  // The delivery fee only when something is delivered.
  assert.equal(selectionTotalWithDelivery([printed], catalog.products), '67 TND');
  assert.equal(selectionTotalWithDelivery([pdf], catalog.products), '50 TND');
  assert.equal(selectionTotalWithDelivery([printed, pdf], catalog.products), '117 TND');
  assert.equal(selectionTotalWithDeliveryAr([pdf], catalog.products), '50 د.ت');
  assert.equal(selectionTotalWithDelivery([{ ...printed, format: 'PDF' }], catalog.products), '50 TND');
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  for (const [file, legend, printedLabel, pdfLabel] of [['products/livre-tajalliyati-2027', 'Format', 'Livre imprimé', 'PDF par e-mail'], ['ar/products/livre-tajalliyati-2027', 'النسخة', 'كتاب ورقي', 'PDF عبر البريد الإلكتروني']]) {
    const html = await page(file);
    assert.ok(html.includes(`<fieldset class="s-choices s-formats"><legend>${legend}</legend><div class="s-choice-list"><label class="s-choice"><input type="radio" name="format" value="Livre imprimé" checked /><span>${printedLabel}</span></label><label class="s-choice"><input type="radio" name="format" value="PDF" /><span>${pdfLabel}</span></label></div></fieldset>`), file);
    // The delivery lines follow the printed book, the email line the PDF (hidden until it is picked).
    assert.match(html, /<li data-for-formats="Livre imprimé">/, file);
    assert.match(html, /<li data-for-formats="PDF" hidden>/, file);
    assert.match(html, /<p class="s-small s-format-note" data-for-formats="PDF" hidden>/, file);
  }
  // Other pieces have no format and keep their delivery lines as they were.
  for (const file of ['products/livre-excellence', 'ar/products/livre-excellence']) assert.doesNotMatch(await page(file), /name="format"|data-for-formats|ou le PDF|نسخة PDF/, file);
  assert.doesNotMatch(await page('products/cle-de-vie'), /name="format"|data-for-formats/);
  for (const file of ['checkout', 'ar/checkout']) {
    const html = await page(file);
    assert.match(html, /<div class="s-email" data-email-field hidden><label>[^<]+<input name="email" type="email"[^>]*required disabled/, file);
    assert.match(html, /<div class="s-delivery" data-delivery-fields><p class="s-form-step"><b>2<\/b>[^<]+<\/p><label>[^<]+<input name="address"[^>]*required/, file);
    assert.match(html, /<p class="s-total s-total-delivery" data-if-delivery>/, file);
    assert.match(html, /<p class="s-total s-total-delivery" data-if-digital hidden>/, file);
  }
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  // The order and its delivery fee are the server's (base44/server/shop.js): the page shows the fee it answers with.
  for (const hook of ["querySelectorAll('[data-if-digital]')", "querySelectorAll('[data-delivery-fields]')", "querySelectorAll('[data-email-field]')", 'format:form.elements.format?.value', "call('shop', { action: 'order'", "querySelectorAll('[data-delivery-fee]')"]) assert.ok(js.includes(hook), hook);
  const css = await readFile(path.join(root, 'commerce.css'), 'utf8');
  assert.ok(css.includes('[data-for-formats][hidden],[data-if-delivery][hidden],[data-if-digital][hidden],[data-delivery-fields][hidden],[data-email-field][hidden]{display:none!important}'));
  // The admin sees each line's edition and format, and the email a PDF goes to.
  const admin = await readFile(path.join(root, 'src/admin.js'), 'utf8');
  assert.ok(admin.includes('[item.option, item.format]') && admin.includes('PDF par e-mail : '));
});
test("Tajalliyati 2027: Rayda's new book at 60 TND printed, her text word for word in Arabic and in French translation, a scene and four photos with her real cover (3 December 2026)", async () => {
  const book = catalog.products.find((p) => p.id === 'livre-tajalliyati-2027');
  assert.equal(book.type, 'book'); assert.equal(book.custom, false);
  assert.equal(book.price.min, 60); assert.equal(book.price.max, 60);
  assert.deepEqual([...book.collections], ['livres']);
  assert.deepEqual([...book.images.map((image) => image.src.replace('/assets/products/organized/', ''))], ['livre-tajalliyati-2027-ugc.jpg', 'livre-tajalliyati-2027-ai-mains.jpg', 'livre-tajalliyati-2027-ai-bureau.jpg', 'livre-tajalliyati-2027-ai-ouvert.jpg', 'livre-tajalliyati-2027-ai-chevet.jpg']);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  // Her text as she sent it (her price line apart), every sentence and point on the Arabic page.
  const hers = ['هذا الكتاب ليس مجرد كلمات تقرؤها، بل هو دليل عملي متكامل صُمم ليأخذ بيدك خطوة بخطوة نحو التغيير الحقيقي.', 'يضم الكتاب مجموعة مختارة من التمارين التطبيقية العميقة التي تهدف إلى:', 'فك الشفرات القديمة وإعادة برمجة عقلك اللاواعي للنجاح.', 'تفعيل قانون الجذب بخطوات تطبيقية بعيداً عن التنظير.', 'التحول إلى النسخة الأقوى والأكثر جاهزية لاستقبال وتحقيق كل ما تطمح إليه في 2027.', 'اجعل عام 2027 نقطة التحول الحقيقية في حياتك، وابدأ رحلة التغيير من الداخل.'];
  const ar = await page('ar/products/livre-tajalliyati-2027');
  for (const text of hers) assert.ok(ar.includes(text), text);
  assert.match(ar, /<h1>كتاب «تجلياتي 2027»<\/h1>/);
  assert.match(ar, /<p class="s-price" data-price>60 د\.ت<\/p>/);
  const fr = await page('products/livre-tajalliyati-2027');
  for (const text of ['Ce livre n’est pas que des mots à lire', 'Activer la loi de l’attraction par des étapes concrètes, loin de la théorie.', 'Faites de 2027 le vrai tournant de votre vie']) assert.ok(fr.includes(text), text);
  assert.match(fr, /<p class="s-price" data-price>60 TND<\/p>/);
  // The gallery says its photos are scenes made from Rayda's photos (here, her book's real cover and pages).
  assert.ok(fr.includes('Les photos sont des mises en scène créées à partir des photos de Rayda.'));
  // The Livres group lists both books, the new one first, in both languages.
  for (const file of ['collections/livres', 'ar/collections/livres']) {
    assert.deepEqual([...(await page(file)).matchAll(/data-product-card="([^"]+)"/g)].map((m) => m[1]), ['livre-tajalliyati-2027', 'livre-excellence'], file);
  }
});
test("the site opens with the leaf, the homepage's leaf is alive, and the first screen is one plant (8 and 9 December 2026)", async () => {
  // Opening the site: decided before anything paints, by the same script that already decides the curtain between pages.
  const { leafArriveScript } = await import('../src/leaf-art.mjs');
  const script = leafArriveScript.replace(/^<script>|<\/script>$/g, '');
  const open = ({ clicked = false, type = 'navigate', referrer = '', reduce = false } = {}) => {
    const classes = new Set(), stored = new Map(clicked ? [['lf-nav', String(Date.now() - 300)]] : []);
    vm.runInNewContext(script, {
      sessionStorage: { getItem: (key) => stored.get(key) ?? null, removeItem: (key) => stored.delete(key) },
      matchMedia: () => ({ matches: reduce }),
      performance: { getEntriesByType: () => [{ type }] },
      document: { documentElement: { classList: { add: (name) => classes.add(name) } }, referrer },
      location: { origin: 'https://rayda-blond.vercel.app' }, URL, Date,
    });
    return [...classes].join(' ');
  };
  assert.equal(open({ referrer: 'https://l.instagram.com/' }), 'lf-intro', 'arriving from Instagram');
  assert.equal(open(), 'lf-intro', 'a typed address or a bookmark');
  assert.equal(open({ type: 'reload', referrer: 'https://rayda-blond.vercel.app/' }), 'lf-intro', 'a reload');
  assert.equal(open({ clicked: true, referrer: 'https://rayda-blond.vercel.app/' }), 'lf-arrive', 'a click on the site: the curtain between pages');
  assert.equal(open({ type: 'back_forward' }), '', 'back and forward');
  assert.equal(open({ referrer: 'https://rayda-blond.vercel.app/' }), '', 'a page of the site opened in a new tab');
  assert.equal(open({ reduce: true }), '', 'reduced motion');
  const css = await readFile(path.join(root, 'leaf.css'), 'utf8');
  assert.match(css, /html\.lf-intro \.lf-curtain\{display:grid;pointer-events:auto;animation:lf-lift 520ms var\(--lf-ease\) 900ms forwards\}/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:/);
  // The homepage's leaf: the locked drawing in parts, moved by src/leaf.js; it rests off screen and for reduced motion.
  const js = await readFile(path.join(root, 'src/leaf.js'), 'utf8');
  assert.match(js, /function liveLeaf\(\)/);
  assert.match(js, /reduce\.matches \|\| !window\.requestAnimationFrame/);
  assert.match(js, /new IntersectionObserver\(/);
  assert.match(js, /visibilitychange/);
  assert.match(js, /root\.classList\.remove\('lf-arrive', 'lf-intro'\)/);
  assert.match(css, /\.g-hero-text \.g-botanical\.lf-alive\{opacity:calc\(\.07 \+ var\(--lf-glow,0\) \* \.055\)\}/);
  assert.match(css, /\.h-front \.g-botanical\.lf-alive\{opacity:calc\(\.07 \+ var\(--lf-glow,0\) \* \.055\)\}/);
  assert.match(js, /document\.querySelector\('\.h-front \.g-botanical, \.g-hero-text \.g-botanical'\)/);
  // The first screen (home.css, homepage only): a size smaller, and on phones Rayda's photo beside the title, so the
  // text and her photo are seen together on every screen. The hero's own markup is the locked one (test above).
  const home = await readFile(path.join(root, 'home.css'), 'utf8');
  // Each block of home.css on its own, up to the next block (later blocks, from 15 December 2026, override some of it).
  const block = (title) => { const i = home.indexOf(title); assert.ok(i >= 0, title); const j = home.indexOf('/* ---------- ', i + 14); return home.slice(i, j < 0 ? undefined : j); };
  const first = block("/* ---------- The first screen: Rayda's words and her photo together");
  assert.ok(first.length > 1000, 'the first-screen block is there');
  assert.ok(first.includes('.g-hero h1{font-size:clamp(50px,min(4.8vw,8vh),72px)}'));
  assert.ok(first.includes('.g-hero-text>p{max-width:560px;margin-top:20px;font-size:15.5px;line-height:1.62}'));
  assert.ok(first.includes('.g-hero-text::before{content:"";float:right;width:calc(var(--photo-w) + 14px);height:calc(var(--photo-h) + 4px)}'));
  assert.ok(first.includes(".g-hero-photo{position:absolute;top:14px;right:20px;width:var(--photo-w);height:var(--photo-h);"));
  assert.ok(first.includes('[dir="rtl"] .g-hero-text::before{float:left}'));
  assert.doesNotMatch(first.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:/, 'sizes only, the same typefaces');
  // A calmer first screen (9 December 2026): her welcome set in its three parts (every word kept; the middle one tap
  // away), the hero's two buttons not shown, and the bar of chapters only once it has gone. The three parts were set by
  // src/home.js; since that night a small script right after the first screen does it (src/home-chapters.mjs).
  const calm = block('/* ---------- A calmer first screen (9 December 2026)');
  assert.ok(calm.length > 500, 'the calmer first-screen block is there');
  assert.ok(calm.includes('.g-hero-text .g-actions{display:none}'));
  assert.ok(calm.includes('.h-welcome-greeting{margin-bottom:12px;color:var(--paper);font-weight:500}'));
  assert.ok(calm.includes('.h-welcome-closing{margin-top:12px;color:var(--sage);font-weight:500}'));
  assert.ok(calm.includes('  .h-welcome .h-welcome-middle{display:none}\n  .h-welcome.is-open .h-welcome-middle{display:block}'), 'phones: the middle waits');
  assert.ok(calm.includes('.h-guide.is-ready{position:fixed;inset-inline:0;top:0;transform:translateY(-110%);visibility:hidden;'));
  assert.ok(calm.includes('.h-guide.is-ready.is-stuck{transform:none;visibility:visible;'));
  assert.doesNotMatch(calm.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:/, 'sizes only, the same typefaces');
  const homeJs = await readFile(path.join(root, 'src/home.js'), 'utf8');
  // Her welcome left the first screen on 15 December 2026 (evening) for « Le mot de Rayda », shown whole: no script
  // folds it any more.
  assert.doesNotMatch(await readFile(path.join(root, 'src/home-chapters.mjs'), 'utf8'), /heroWelcomeScript|Lire tout le mot de Rayda/);
  assert.ok(homeJs.includes("guide.classList.add('is-ready');"));
  // The set of four (15 December 2026): the shop first, then Coaching, Formations and Avis, each drawn as a leaf in the
  // site's leaf style, in both languages; since that evening in « Bienvenue dans ma boutique », under the first screen.
  // WhatsApp is no longer there (it left the site that day). And the sprig on her photo's frame.
  const { siteShortcuts: heroShortcuts, heroSprig, welcomeChapter } = await import('../src/home-chapters.mjs');
  assert.ok(welcomeChapter('fr').endsWith(heroShortcuts('fr') + '</section>') && welcomeChapter('ar').endsWith(heroShortcuts('ar') + '</section>'));
  const links = (html) => [...html.matchAll(/<a class="h-offer h-offer-[a-z]+" href="([^"]+)" style="--i:\d">[\s\S]*?<b class="h-offer-name">([^<]+)<\/b>/g)].map((m) => m[1] + ' ' + m[2]);
  assert.deepEqual(links(heroShortcuts('fr')), ['/collections/all/ Boutique', '/coaching/ Coaching', '/formations/ Séance vidéo', '/vos-mots/ Avis']);
  assert.deepEqual(links(heroShortcuts('ar')), ['/ar/boutique/ المتجر', '/ar/coaching/ الكوتشينغ', '/ar/formations/ جلسة بالفيديو', '/ar/vos-mots/ الآراء']);
  assert.ok(heroShortcuts('fr').startsWith('<nav class="h-offers" ') && heroShortcuts('fr').includes('<a class="h-offer h-offer-shop" href="/collections/all/" style="--i:0">'), 'the shop comes first');
  assert.equal((heroShortcuts('fr').match(/<svg viewBox="[\d ]+" fill="currentColor" aria-hidden="true">/g) || []).length, 4);
  assert.ok(heroShortcuts('fr').includes('Disponible maintenant.') && heroShortcuts('ar').includes('متاحة الآن.'), 'the first session is there (30 December 2026)');
  assert.doesNotMatch(heroShortcuts('fr') + heroShortcuts('ar'), /wa\.me|WhatsApp|واتساب/, 'no WhatsApp in the first section');
  assert.equal((heroShortcuts('fr').match(/class="lv-(leaf|body)/g) || []).length, 6);
  // Aymen's notes that night: cream only behind the set of four; her welcome back on the forest, so the first section
  // ends in forest before the cream shop chapter.
  const notes = block("/* ---------- Aymen's notes on the first screen (15 December 2026, night)");
  assert.ok(notes.includes('.g-hero-text>.h-hero-voice{margin-inline:0;padding-inline:0;background:none;color:var(--cream)}'));
  assert.ok(notes.includes('.g-hero-text>.h-offers{padding-bottom:26px;border-end-start-radius:clamp(44px,5vw,80px)}'));
  assert.doesNotMatch(notes.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:|#[0-9a-f]{3,8}\b/i, 'the same typefaces, and only the brand’s colour variables');
  // Then (that same night): the living leaf drawn above the forest and the cream band with a difference blend, so the one
  // leaf lightens the forest and darkens the cream where it passes; wider than 900 px, the title's line keeps clear of the
  // sprig.
  const between = block('/* ---------- The first section between phone and laptop, and the leaf across both colours');
  assert.ok(between.includes('.g-hero-text .g-botanical{z-index:3;mix-blend-mode:difference}'));
  assert.ok(between.includes('.g-hero-text>.h-hero-lead{max-width:min(34em,calc(100% - 72px))}'));
  assert.doesNotMatch(between.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:|#[0-9a-f]{3,8}\b/i, 'the same typefaces, and only the brand’s colour variables');
  // Up to 900 px one fluid composition (the user's ask: no sizes that jump at a given width): her photo the full width of
  // the page at the top, starting where the text starts so the sprig stays on its corner; every size follows the window.
  const fluid = block('/* ---------- The first section, fluid from phones to upright tablets (15 December 2026, night)');
  assert.ok(fluid.includes('@media(max-width:900px){'));
  assert.ok(fluid.includes('--photo-w:calc(100vw - 2 * var(--hero-start));--photo-h:min(calc(var(--photo-w) * .56),46vh)'));
  assert.ok(fluid.includes('.g-hero>.g-hero-photo{order:-1;position:relative;inset:auto;align-self:flex-start;width:var(--photo-w);'));
  assert.ok(fluid.includes('.g-hero h1{min-height:0;padding-inline-end:0;font-size:clamp(32px,calc(4.2vw + 16px),56px);'));
  assert.doesNotMatch(fluid.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:|#[0-9a-f]{3,8}\b/i, 'the same typefaces, and only the brand’s colour variables');
  assert.ok(heroSprig.startsWith('<div class="h-sprig" aria-hidden="true"><svg ') && (heroSprig.match(/class="lv-leaf/g) || []).length === 5);
  // One wind: the living leaf tells the first screen of each gust, the sprig and the icons rustle (reduced motion: still).
  assert.match(js, /hero\.dispatchEvent\(new CustomEvent\('lf:gust'/);
  assert.ok(homeJs.includes("heroSection.addEventListener('lf:gust'"));
  const leaves = block("/* ---------- The first screen's leaves (9 December 2026)");
  for (const rule of ['.h-welcome .h-welcome-middle{display:none}', '.h-sprig.is-rustling .lv-leaf{', '.h-offers.is-rustling .h-offer:not(:hover)', '[dir="rtl"] .h-sprig svg{transform:scaleX(-1)}', '[dir="rtl"] .g-hero-accent{margin-left:0;margin-right:4px;padding-left:0;padding-right:20px;border-left:0;border-right:1px solid var(--sage)}', '@media(prefers-reduced-motion:reduce){\n  .h-sprig .lv-leaf,'])
    assert.ok(leaves.includes(rule), rule);
  // The header in the same style, on every page: round controls and the site's leaf under the page you are on.
  const header = await readFile(path.join(root, 'header.css'), 'utf8');
  assert.ok(header.includes('.g-desktop-nav a:hover::after,.g-desktop-nav a[aria-current="page"]::after{transform:translateX(-50%) scale(1) rotate(0)}'));
  assert.doesNotMatch(header.slice(header.indexOf('/* ---------- The header, in the style of the homepage')).replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:/);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const file of ['dist/index.html', 'dist/ar/index.html']) {
    const html = await readFile(path.join(root, file), 'utf8');
    assert.ok(html.includes('<div class="g-botanical h-front-leaf" aria-hidden="true"><svg viewBox="0 0 420 610" fill="none" aria-hidden="true">'), file + ': the still drawing is in the page; the script brings it to life');
    assert.ok(html.includes("d.classList.add('lf-intro')"), file);
    // Since 15 December 2026 (evening): the title, its line and the button, then her photo; the set of four in the
    // section under the first screen. That night: the new pieces on her photo, their three photos fanned.
    assert.match(html, /<p class="h-front-lead">[^<]*<\/p><div class="h-front-actions"><a class="g-button h-hero-shop" href="[^"]+">[^<]+<span aria-hidden="true">↗<\/span><\/a><\/div><\/div><div class="h-portrait" style="--leaf-photo:/, file + ': the title, then the button');
    assert.match(html, /<a class="h-new-card" href="#nouveautes" data-show-new aria-label="[^"]+"><span class="h-new-thumbs" aria-hidden="true" style="--n:2">(<img src="\/assets\/products\/organized\/480\/[^"]+" alt="" width="96" height="96" decoding="async" style="--i:\d" \/>){2}<\/span>/, file + ': the new pieces on her photo (two since 16 December)');
    assert.match(html, /<section class="h-hello" id="bienvenue"[^>]*>[\s\S]*?<nav class="h-offers" /, file + ': the set of four in the welcome');
  }
});

test("phones: the green first screen fills the screen under the header, its parts laid out over all of it; computers and tablets unchanged (9 December 2026)", async () => {
  const home = await readFile(path.join(root, 'home.css'), 'utf8');
  const start = home.indexOf('/* ---------- Phones: the first screen fills the screen, as on computers (9 December 2026)');
  assert.ok(start > 0, 'the block is in home.css');
  const end = home.indexOf('/* ---------- ', start + 10);
  const block = home.slice(start, end === -1 ? undefined : end);
  assert.ok(block.includes('@media(max-width:700px){\n  .g-hero{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:1fr auto 1.25fr;min-height:calc(100vh - var(--hero-top,95px))}'), 'at least as tall as the screen under the header');
  assert.ok(block.includes('@supports(height:1lvh){@media(max-width:700px){.g-hero{min-height:calc(100lvh - var(--hero-top,95px))}}}'), "the green goes on to the browser's largest height");
  // Phones taller than 600 px: the title beside her photo at the top, her words in the middle, the icons at the bottom,
  // the room left over shared evenly between them, and the parts fit the height shown with the browser's bars out.
  assert.ok(block.includes('@media(max-width:700px) and (min-height:601px){\n  .g-hero{--screen:100vh;'), 'short phones keep their compact first screen');
  assert.ok(block.includes('.g-hero-text{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(16px,1fr) auto auto minmax(16px,1fr) auto;padding-top:var(--hero-pad);padding-bottom:var(--hero-pad-end)}'), 'the parts over the whole screen, the room shared evenly');
  assert.ok(block.includes('.g-hero h1{grid-row:1;display:flex;flex-direction:column;justify-content:center;min-height:var(--photo-h);padding-inline-end:calc(var(--photo-w) - 8px)}'), 'the title beside her photo, centred on its height');
  assert.ok(block.includes('.g-hero-text>p.h-welcome{grid-row:3;margin-top:0}') && block.includes('.g-hero-text>.h-more{grid-row:4;justify-self:start}'), 'her words and the link in the middle');
  assert.ok(block.includes('.g-hero-text>.h-offers,.g-hero-text .h-more+.g-actions+.h-offers{grid-row:6;margin-top:0}'), 'the icons at the bottom');
  assert.ok(block.includes('.g-hero-photo{top:var(--hero-pad)}') && block.includes('.h-sprig{top:calc(var(--hero-pad) - var(--sprig-w) * .07)}'), 'her photo and the sprig at the top, with the title');
  assert.ok(block.includes('@supports(height:1svh){@media(max-width:700px) and (min-height:601px){.g-hero{--screen:100svh;--skirt:max(calc(100lvh - 100svh),88px);min-height:calc(100svh - var(--hero-top,95px) + var(--skirt));padding-bottom:var(--skirt)}}}'), "the parts fit the height shown with the browser's bars out, the green goes on under them");
  // Every rule here is for phones (700 px wide or less): computers and tablets are unchanged. Sizes only.
  const rules = block.replace(/\/\*[\s\S]*?\*\//g, '');
  const media = [...rules.matchAll(/@media([^{]*)\{/g)].map((m) => m[1]);
  assert.ok(media.length >= 4 && media.every((m) => m.includes('(max-width:700px)')), JSON.stringify(media));
  assert.doesNotMatch(rules, /font-family|font\s*:/);
  const homeJs = await readFile(path.join(root, 'src/home.js'), 'utf8');
  assert.ok(homeJs.includes("heroSection.style.setProperty('--hero-top', Math.max(0, Math.round(y)) + 'px');"), 'src/home.js tells home.css where the first screen starts');
});

test("the first screen, checked against the design skills: there from the first frame, its welcome shaped before it shows, hover only with a mouse, a 44 px link, the sprig resting out of sight (9 December 2026, night)", async () => {
  const home = await readFile(path.join(root, 'home.css'), 'utf8');
  const start = home.indexOf('/* ---------- The first screen, checked against the design skills (9 December 2026, night)');
  assert.ok(start > 0, 'the block is in home.css');
  const end = home.indexOf('/* ---------- ', start + 10);
  const block = home.slice(start, end === -1 ? undefined : end);
  // There from the first frame: no hiding and fading back in on the first screen (the leaf curtain is its opening).
  assert.ok(block.includes('.g-motion .g-hero [data-reveal]{opacity:1}'));
  assert.ok(block.includes('.g-motion .g-hero [data-reveal].is-revealed,.g-hero [data-reveal].is-revealed{animation:none}'));
  // Her welcome takes its three parts when the page is built (since 15 December 2026, evening, in « Le mot de Rayda »,
  // under the shop; it used to be shaped by a small script right after the first screen), in both languages.
  const { wordChapter } = await import('../src/home-chapters.mjs');
  const parts = wordChapter('fr', 'Un.<br />Deux.<br />Trois.<br />Quatre.', 'Issolatej');
  assert.ok(parts.includes('<blockquote class="h-word-text"><p class="h-word-greeting">Un.</p><p class="h-word-middle">Deux.</p><p class="h-word-closing">Trois.<br />Quatre.</p></blockquote>'));
  assert.ok(wordChapter('ar', 'أول… خُذ آخر.', 'Issolatej').includes('<p class="h-word-middle">أول…</p><p class="h-word-closing">خُذ آخر.</p>'));
  for (const [file, lang] of [['src/guidance-pages.mjs', 'fr'], ['src/guidance-pages-ar.mjs', 'ar']]) {
    const page = await readFile(path.join(root, file), 'utf8');
    assert.ok(page.includes("shopProducts(catalog))}</div></section>\n  ${homeGuide('" + lang + "')}"), file);
    // Since 15 December 2026 (night) the first screen has nothing that waits to be revealed: it is there from the start.
    assert.doesNotMatch(page.match(/const home = `(<section class="h-front"[\s\S]*?<\/section>)/)[1], /data-reveal/, file);
  }
  // "Lire tout le mot de Rayda": a 44 px target, only as wide as its words; opened, the rest eases in; the keyboard's
  // focus drawn in light green; no last word alone on a line; "Bientôt" readable; the sprig rests out of sight.
  for (const rule of ['.h-more{position:relative;align-self:flex-start;padding-inline-end:3px}', '.h-more::before{content:"";position:absolute;inset:-2px 0}', '@keyframes h-unfold{from{opacity:0;transform:translateY(4px)}}', 'html:not([dir="rtl"]) .h-welcome.is-open .h-welcome-middle{animation:h-unfold 280ms var(--ease-out,ease-out)}', '.h-welcome:focus-visible{outline:2px solid var(--sage);outline-offset:8px;border-radius:6px}', '.h-welcome>span{text-wrap:pretty}', '.h-offer-soon{font-size:10px;letter-spacing:.01em;text-transform:none}', '.g-hero.is-resting .h-sprig .lv-leaf{animation-play-state:paused}']) assert.ok(block.includes(rule), rule);
  assert.ok(block.includes('@media(max-width:374px){html:not([dir="rtl"]) .h-offer-soon{inset-inline-start:auto;inset-inline-end:-2px}}'), '"Bientôt" clears "Avis" on narrow phones');
  const media = [...block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@media([^{]*)\{/g)].map((m) => m[1]);
  assert.deepEqual(media, ['(max-width:374px)'], 'otherwise the same on every screen');
  assert.doesNotMatch(block.replace(/\/\*[\s\S]*?\*\//g, ''), /font-family|font\s*:/, 'no new typeface');
  // Hover only with a mouse: outside @media(hover:hover) and (pointer:fine), no hover rule is left on the first screen
  // (the reduced-motion resets, which turn hover effects off, set aside).
  const outside = (css, opening) => {
    let out = '', i = 0;
    for (;;) {
      const at = css.indexOf(opening, i);
      if (at === -1) return out + css.slice(i);
      out += css.slice(i, at);
      let depth = 0, j = css.indexOf('{', at);
      for (; j < css.length; j++) { if (css[j] === '{') depth++; else if (css[j] === '}' && --depth === 0) break; }
      i = j + 1;
    }
  };
  const ungated = outside(outside(home.replace(/\/\*[\s\S]*?\*\//g, ''), '@media(hover:hover) and (pointer:fine){'), '@media(prefers-reduced-motion:reduce){').replace(/:not\(:hover\)/g, '');
  assert.doesNotMatch(ungated, /\.(h-offer|h-offer-coaching|h-more|g-hero-photo)(:is\(:hover|:hover)/, 'hover needs a mouse');
  assert.ok(home.includes('@media(hover:hover) and (pointer:fine){\n  .h-offer:hover .h-offer-icon{background:var(--sage);border-color:var(--sage);color:var(--forest);transform:translateY(-2px)}'));
  assert.ok(home.includes('.h-offer:focus-visible .h-offer-icon{background:var(--sage);border-color:var(--sage);color:var(--forest);transform:translateY(-2px)}'), 'the keyboard keeps it');
  assert.ok(home.includes('.h-offer:active .h-offer-icon{transform:scale(.95);transition-duration:120ms;transition-timing-function:var(--ease-out,ease-out)}'), 'a gentler press');
  assert.ok(home.includes('.h-more:active{color:var(--sage);text-decoration-color:currentColor}'), 'a press a finger can see');
  const homeJs = await readFile(path.join(root, 'src/home.js'), 'utf8');
  assert.ok(homeJs.includes("heroSection.classList.toggle('is-resting', !heroInView || document.hidden);") && homeJs.includes("document.addEventListener('visibilitychange', rest);"));
  assert.ok(!homeJs.includes("more.textContent ="), 'the welcome is no longer set by src/home.js');
  assert.ok(homeJs.includes('var hero = heroSection || guide.previousElementSibling;'), 'the bar of chapters watches the first screen itself, not the script beside it');
});
test("Rayda's messages of 14 December: the student for her book, « الكاش », the Love bracelet, the contact form and the sort menu", async () => {
  const byId = (id) => catalog.products.find((p) => p.id === id);
  // "بالنسبة لكتاب تالّقك هو اختيارك لازمني تاريخ ولادة التلميذ و اسمه": the checkout asks for the student.
  assert.equal(byId('livre-excellence').student, true);
  assert.ok(catalog.products.filter((p) => p.student).every((p) => p.id === 'livre-excellence'));
  // The line saying the meaning "belongs to the approach" is gone everywhere, with « selon la démarche de Rayda ».
  assert.ok(catalog.products.every((p) => !(p.details || []).some((line) => /démarche de (Rayda|la créatrice)/.test(line))), 'no « démarche » line');
  const amour = byId('bracelet-amour');
  assert.equal(amour.readDescription, true);
  assert.equal(amour.benefits, undefined);
  const cash = byId('billet-cash');
  assert.equal(cash.price.min, 20);
  assert.deepEqual([...cash.collections], ['portefeuilles']);
  assert.equal(cash.custom, false);
  assert.equal(cash.readDescription, true);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  for (const [file, step, name, birth] of [['checkout', 'Pour préparer le livre', 'Prénom de l’élève', 'Date de naissance de l’élève'], ['ar/checkout', 'لتحضير الكتاب', 'اسم التلميذ', 'تاريخ ولادة التلميذ']]) {
    const html = await page(file);
    assert.match(html, /<div class="s-personal s-student" data-student-fields hidden>/, file);
    for (const words of [step, name, birth]) assert.ok(html.includes(words), file + ': ' + words);
    assert.match(html, /name="studentName"[^>]*required disabled/, file);
    assert.match(html, /name="studentBirthDate" type="date"[^>]*required disabled/, file);
  }
  assert.ok((await page('products/livre-excellence')).includes('Avec le prénom de l’élève et sa date de naissance'));
  assert.ok((await page('ar/products/livre-excellence')).includes('مع اسم التلميذ وتاريخ ولادته'));
  // Her bill: her words in both languages, her price, and a line that sends visitors to her description.
  const cashFr = await page('products/billet-cash'), cashAr = await page('ar/products/billet-cash');
  assert.match(cashFr, /<h1[^>]*>Le Cash<\/h1>/);
  assert.match(cashAr, /<h1[^>]*>الكاش<\/h1>/);
  assert.ok(cashFr.includes('Cette méthode repose sur le principe selon lequel le subconscient ne fait pas de distinction entre la réalité et l’imagination.'));
  assert.ok(cashAr.includes('هذه عملة ورقية من فئة الـ100 دولار معززة بكودين للوفرة المالية'));
  assert.ok(cashAr.includes('الورقة المالية مشحونة بطاقة ريكي المال و القرآن الكريم'));
  assert.match(cashFr, /20 TND/);
  assert.ok(cashFr.includes('<p class="s-read-description"><a href="#description">Pour vous faire une idée claire de la pièce, merci de lire sa description. <span aria-hidden="true">↓</span></a></p>'));
  assert.ok(cashAr.includes('<p class="s-read-description"><a href="#description">لأخذ فكرة واضحة عن القطعة نرجو منك قراءة الوصف. <span aria-hidden="true">↓</span></a></p>'));
  assert.match(cashFr, /id="description"/);
  // The Love bracelet: her description leads the page, the line replaces our two bullet points, no « spiritual meaning ».
  const amourAr = await page('ar/products/bracelet-amour');
  assert.ok(amourAr.includes('<p class="s-read-description">لأخذ فكرة واضحة عن القطعة نرجو منك قراءة الوصف.</p>'));
  assert.doesNotMatch(amourAr, /class="s-benefits"|المعنى الروحي|مرتبط بطاقة الحب واللطف/);
  assert.doesNotMatch(await page('products/bracelet-amour'), /class="s-benefits"|signification spirituelle|Associé à l'énergie d'amour/);
  // Contact: the goal she asked visitors to name, and a message focused on it.
  const contactAr = await page('ar/contact'), contactFr = await page('contact');
  assert.match(contactAr, /<label>الهدف الذي تريد تحقيقه<input name="subject"/);
  assert.ok(contactAr.includes('placeholder="ركّز على الهدف الذي تريد الوصول إليه…"'));
  assert.doesNotMatch(contactAr, /رغبتكم الحالية|التعارف/);
  assert.match(contactFr, /<label>L’objectif que vous souhaitez atteindre<input name="subject"/);
  // The goal travels with the message, which the site now sends itself (15 December 2026).
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  assert.ok(js.includes("goal: value('subject')"));
  // The sort menu says it in words: Rayda didn't understand « تصاعديًا / تنازليًا ».
  assert.ok((await page('ar/boutique')).includes('السعر: من الأقل إلى الأعلى'));
  assert.match(await page('collections/all'), /Prix[  ]: du moins cher au plus cher/);
});

test("WhatsApp leaves the site: no number anywhere, and the contact page sends the message to Rayda itself (15 December 2026)", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  assert.equal(configContext.window.STORE_CONFIG.contact.phone, undefined, 'no phone number in the site’s settings');
  // Every public page and script: no WhatsApp link, no « WhatsApp » for visitors (only Rayda's admin speaks of her agent).
  const files = [];
  const walk = async (dir) => { for (const entry of await readdir(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) await walk(full); else if (/\.(html|js)$/.test(entry.name)) files.push(full); } };
  await walk(path.join(root, 'dist'));
  assert.ok(files.length > 100, 'the whole site was read');
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    const rel = path.relative(path.join(root, 'dist'), file).split(path.sep).join('/');
    // Only Rayda's admin has one, made from the number a client left with her order, to send her a session's password
    // (30 December 2026): no number is written there either.
    if (rel === 'src/admin.js') assert.deepEqual(text.match(/wa\.me\/[^ ]*/g), ["wa.me/'"]); else assert.doesNotMatch(text, /wa\.me\//, file);
    if (!/^(admin\/|src\/admin)/.test(rel)) assert.doesNotMatch(text, /WhatsApp|واتساب/, file);
  }
  await assert.rejects(access(path.join(root, 'dist/src/contact-ar.js')), 'the Arabic WhatsApp script is gone');
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  for (const [file, send, done, note] of [
    ['contact', 'Envoyer mon message', 'Votre message est envoyé à Rayda.', 'Laissez votre téléphone ou votre e-mail (ou les deux) pour que Rayda vous réponde.'],
    ['ar/contact', 'إرسال رسالتي', 'أُرسلت رسالتك إلى رايدا.', 'اترك رقم هاتفك أو بريدك الإلكتروني (أو كليهما) لترد عليك رايدا.']
  ]) {
    const html = await page(file);
    assert.equal((html.match(/<form class="g-contact-form" data-message-form>/g) || []).length, 1, file);
    assert.doesNotMatch(html, /data-contact-form|g-contact-phone/, file);
    assert.match(html, /name="name"[^>]*required/, file);
    assert.match(html, /name="message"[^>]*required/, file);
    assert.match(html, /name="phone" type="tel"/, file);
    assert.match(html, /name="email" type="email"/, file);
    for (const words of [send, done, note]) assert.ok(html.includes(words), file + ': ' + words);
    assert.match(html, /<p class="s-order-error" data-message-error role="alert" hidden><\/p>/, file);
  }
  // The ordering chapter's question goes to the contact page, in each language.
  assert.match(await page(''), /<a class="h-ask" href="\/contact\/">/);
  assert.match(await page('ar'), /<a class="h-ask" href="\/ar\/contact\/">/);
  // The script sends it to the shop function, and fills the first line for a piece or the courses.
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  assert.ok(js.includes("{ action: 'message', name: value('name'),"));
  assert.ok(js.includes("call('shop', Object.assign({ form: await token }, message)"));
  // With the form's token, asked for when the page opens (Base44's third security scan, 15 December).
  assert.ok(js.includes("call('shop', { action: 'form', purpose: 'message' })"));
  assert.ok(js.includes("'Bonjour Rayda, merci de me prévenir quand vos prochaines séances en vidéo seront disponibles.'"));
  assert.ok(js.includes("'Bonjour Rayda, je souhaite en savoir plus sur : ' + name + '.'"));
});

test("checkout: pay on delivery or by Wafa Cash, to Raida Ghrab in Sfax, the receipt asked for when Rayda confirms (15 December 2026)", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (file) => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  // Paid within 48 hours, then Rayda calls to confirm (Aymen, 17 December 2026): on the option, in its box, for the PDF
  // and in the confirmation, which names the last moment.
  for (const [file, cod, wafa, keep, within, call, result] of [
    ['checkout', 'À la livraison', 'Wafa Cash', 'gardez le reçu, elle vous le demande.', 'Un transfert à Rayda depuis une agence Wafa Cash, dans les 48 heures.</small>',
      '(Tunisie), <b>dans les 48 heures</b> qui suivent votre commande.</p><p>Rayda vous appelle ensuite pour la confirmer', 'dans les 48 heures, soit avant le <b data-result-payby></b>. Rayda vous appelle ensuite pour confirmer votre commande'],
    ['ar/checkout', 'عند الاستلام', 'وفا كاش (Wafa Cash)', 'احتفظوا بالوصل، فهي تطلبه منكم.', 'تحويل إلى رايدا من إحدى وكالات وفا كاش، في أجل 48 ساعة.</small>',
      'تونس، <b>في أجل 48 ساعة</b> من طلبكم.</p><p>بعدها تتصل بكم رايدا لتأكيد الطلب', 'في أجل 48 ساعة، أي قبل <b data-result-payby></b>. بعدها تتصل بكم رايدا لتأكيد طلبكم']
  ]) {
    const html = await page(file);
    assert.match(html, /<div class="s-payment" data-payment-fields role="radiogroup"/, file);
    assert.ok(html.includes(`<label class="s-pay-option" data-pay-cod><input type="radio" name="payment" value="cash_on_delivery" checked /><span><b>${cod}</b>`), file);
    assert.ok(html.includes(`<input type="radio" name="payment" value="wafacash" /><span><b>${wafa}</b>`), file);
    assert.match(html, /<div class="s-wafa" data-wafa-box hidden><p>[^<]+<b data-checkout-grand-total><\/b>/, file);
    assert.match(html, /<b( dir="ltr")? data-wafa-name>Raida Ghrab<\/b>/, file);
    assert.ok(html.includes(keep), file);
    assert.match(html, /<p data-result-wafa hidden>/, file);
    for (const text of [within, call, result]) assert.ok(html.includes(text), file + ': ' + text);
    assert.match(html, /<p class="s-small" data-if-digital hidden>[^<]*(48 heures|48 ساعة)[^<]*<\/p>/, file);
    assert.match(html, /<span data-result-cod>/, file);
  }
  {
    const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
    assert.ok(js.includes('const PAY_WITHIN_HOURS = 48;'));
    assert.ok(js.includes("el.hidden = r.data.payment === 'wafacash';"), '« Rayda la confirme très vite » only when paid on delivery');
  }
  assert.ok((await page('checkout')).includes('Paiement à la livraison ou par Wafa Cash, au choix.'));
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  assert.ok(js.includes("client, payment, lang: isAr ? 'ar' : 'fr' });"));
  assert.ok(js.includes("if (!physical) box.querySelector('input[value=\"wafacash\"]').checked = true;"), 'a PDF alone: Wafa Cash');
  // Every page's footer says both ways to pay.
  assert.ok((await page('')).includes('Paiement à la livraison ou par Wafa Cash</span>'));
  assert.ok((await page('ar')).includes('الدفع عند الاستلام أو عبر وفا كاش</span>'));
});

test("what matters stands out the same way on every page: one main button, one second button, clear choices, photos without sharp corners (15 December 2026)", async () => {
  const css = (await readFile(path.join(root, 'standout.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /font-family|font\s*:/, 'the same typefaces');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(/i, 'only the brand’s colour variables');
  // That night (Aymen: no « highlight » under the buttons, nothing turning light green then white): a leaf, with no
  // block of colour under it, its arrow in a small round; sage with forest letters on the forest sections.
  assert.ok(css.includes('.g-button{--btn-bg:var(--forest);--btn-ink:var(--cream);'), 'the main action: a forest leaf');
  assert.match(css, /\.g-button\{[^}]*border-start-start-radius:var\(--leaf-r\);border-end-end-radius:var\(--leaf-r\);/, 'two opposite corners rounded');
  assert.doesNotMatch(css, /--btn-shadow|\d+px \* var\(--dx\)\) \d+px 0/, 'no hard block of colour under any button or choice');
  assert.ok(css.includes('.s-mobile-buybar) .g-button{--btn-bg:var(--sage);--btn-ink:var(--forest);'), 'on the forest: a sage leaf');
  assert.doesNotMatch(css, /background:var\(--(paper|cream)\)/, 'nothing turns white or cream when pointed at');
  // Hover only with a mouse: once the @media(hover:hover) and (pointer:fine) blocks, the touch screens' block (which
  // keeps a tapped button in its own colours, over older rules) and the reduced-motion resets are set aside, no :hover
  // is left (a finger leaves nothing lit behind it).
  assert.ok(css.includes('@media(hover:none){\n  html body .g-button.g-button:hover{border-color:transparent;background:var(--btn-bg);color:var(--btn-ink);'), 'a tapped button keeps its colours on a phone');
  const without = (text, head) => { let out = text, i; while ((i = out.indexOf(head)) >= 0) { let depth = 0, j = out.indexOf('{', i); for (; j < out.length; j++) { if (out[j] === '{') depth++; else if (out[j] === '}' && --depth === 0) break; } out = out.slice(0, i) + out.slice(j + 1); } return out; };
  assert.doesNotMatch(without(without(without(css, '@media(hover:hover) and (pointer:fine)'), '@media(hover:none)'), '@media(prefers-reduced-motion:reduce)'), /:hover/, 'hover only with a mouse');
  assert.ok(css.includes('.s-choice input:checked+span{border-color:var(--forest);background:var(--forest);color:var(--cream);box-shadow:none}'), 'the chosen option: forest, nothing under it');
  assert.ok(css.includes(':is(.h-needs a,.h-filters [data-filter],.h-chip,.s-collections a,.s-feature-filters button):not([aria-pressed="true"]):not([aria-current]):not(.is-active){border-color:transparent;background:color-mix(in srgb,var(--forest) 7%,transparent);'), 'chips are tints, never white');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const file of ['index.html', 'ar/index.html', 'products/collier-cle/index.html', 'ar/products/collier-cle/index.html', 'checkout/index.html', 'coaching/index.html', 'contact/index.html']) {
    const html = await readFile(path.join(root, 'dist', file), 'utf8');
    const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(sheets.at(-1), '/standout.css', file + ' loads it last');
  }
  await access(path.join(root, 'dist/standout.css'));
});

test("the stone keyring carries her BaZi accessories text, and the Arbre de Vie keyring has left the shop (14 December 2026)", async () => {
  const { productsAr } = await import('../src/catalog-ar.mjs');
  const { productTexts } = await import('../src/product-texts.mjs');
  const { shopGroups } = await import('../src/shop-pages.mjs');
  const byId = (id) => catalog.products.find((p) => p.id === id);
  // She sent no other text for it, and its model follows the buyer's BaZi chart: her text of 17 September, word for word.
  assert.equal(byId('porte-cles-pierre').description, byId('bracelet-bazi').description);
  assert.equal(productsAr['porte-cles-pierre'].description, productsAr['bracelet-bazi'].description);
  assert.equal(productTexts['porte-cles-pierre'], productTexts['bracelet-bazi']);
  assert.ok(productsAr['porte-cles-pierre'].description.startsWith('لأن لكل شخص خريطة طاقية مختلفة'));
  assert.ok(!('porte-cles-arbre-vie' in productsAr));
  assert.equal(shopGroups.find((g) => g.slug === 'porte-cles').inside, 'Pierre, Amour, Chance, Voyage, Protection');
  assert.equal(shopGroups.find((g) => g.slug === 'porte-cles').insideAr, 'الحجر، الحب، الحظ، السفر، الحماية');
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = (p) => readFile(path.join(root, 'dist', p, 'index.html'), 'utf8');
  const fr = await page('products/porte-cles-pierre'), ar = await page('ar/products/porte-cles-pierre');
  assert.ok(fr.includes('Parce que chaque personne a une carte énergétique différente'));
  assert.ok(fr.includes('Une pièce qui porte votre empreinte'));
  assert.ok(ar.includes('أكسسوارات البازي و هي ابتكار توصلتُ إليه'));
  assert.ok(ar.includes('قطعة تحمل طابعك الخاص'));
  for (const html of [fr, ar]) {
    assert.match(html, /id="description"/);
    // Our old line about the photo gave way to her text (the short pitch under the name stays).
    assert.doesNotMatch(html, /photographié avec une pierre pendante|ميدالية مفاتيح أو حقيبة/);
  }
  // The old address of the Arbre de Vie keyring sends visitors to the keyrings instead of a dead link.
  assert.match(await page('products/porte-cles-arbre-vie'), /http-equiv="refresh" content="0; url=\/collections\/porte-cles\/"/);
  assert.match(await page('ar/products/porte-cles-arbre-vie'), /http-equiv="refresh" content="0; url=\/ar\/collections\/porte-cles\/"/);
  for (const file of ['', 'ar', 'ar/boutique', 'collections/all', 'collections/porte-cles', 'ar/collections/porte-cles']) {
    assert.doesNotMatch(await page(file), /data-product-card="porte-cles-arbre-vie"|href="\/(ar\/)?products\/porte-cles-arbre-vie\/"/, file || 'home');
  }
});

test("the homepage in a visitor's order and a bar at the bottom of phones (15 December 2026, evening)", async () => {
  // The bar: on every page but a product's, the coaching booking, the checkout and the coaching payment (they have their
  // own buttons at the bottom), in both languages; Accueil, Boutique, Coaching and Menu, the page you are on marked and
  // the pill under it. Since that night the basket is in the phone's header, with the language, the networks and the
  // clients' words (« Avis »), and no longer in the bar.
  const { tabBar, tabBarHidden, avisLink } = await import('../src/tab-bar.mjs');
  for (const page of ['products/billet-cash', 'checkout', 'coaching/paiement']) assert.ok(tabBarHidden(page) && tabBar('fr', page) === '' && tabBar('ar', page) === '', page);
  // The coaching page keeps the bar since 17 December 2026; its step buttons stop above it.
  for (const page of ['', 'boutique', 'collections/all', 'parcours/amour', 'coaching', 'coaching/confirmation', 'formations', 'contact', 'vos-mots', 'a-propos']) assert.ok(!tabBarHidden(page), page);
  const links = html => [...html.matchAll(/<a class="g-tab" href="([^"]+)"( aria-current="page")?>[\s\S]*?<span>([^<]+)<\/span><\/a>/g)].map(m => m[1] + ' ' + m[3] + (m[2] ? ' *' : ''));
  assert.deepEqual(links(tabBar('fr', '')), ['/ Accueil *', '/collections/all/ Boutique', '/coaching/ Coaching']);
  assert.deepEqual(links(tabBar('fr', 'parcours/amour')), ['/ Accueil', '/collections/all/ Boutique *', '/coaching/ Coaching']);
  assert.deepEqual(links(tabBar('ar', 'coaching/confirmation')), ['/ar/ الرئيسية', '/ar/boutique/ المتجر', '/ar/coaching/ الكوتشينغ *']);
  assert.ok(tabBar('fr', 'parcours/amour').startsWith('<nav class="g-tabbar" aria-label="Raccourcis" data-tabbar style="--at:1"><span class="g-tab-pill" aria-hidden="true"></span>'));
  assert.ok(tabBar('fr', 'contact').includes('style="--at:0" data-pill="off"'), 'no pill where no tab is the page');
  for (const lang of ['fr', 'ar']) {
    const bar = tabBar(lang, 'contact');
    assert.doesNotMatch(bar, /data-open-selection|data-selection-count/, lang + ': the basket is in the header now');
    assert.match(bar, /<button class="g-tab" type="button" data-tab-menu aria-controls="g-menu" aria-expanded="false" aria-label="[^"]+">/);
    assert.equal((bar.match(/class="g-tab"/g) || []).length, 4);
    assert.ok(bar.endsWith('</button></nav>'));
  }
  assert.match(avisLink('fr'), /^<a class="g-avis-link" href="\/vos-mots\/" aria-label="Avis des clientes"><svg /);
  assert.match(avisLink('ar'), /^<a class="g-avis-link" href="\/ar\/vos-mots\/" aria-label="آراء الزبائن"><svg /);
  // Both stylesheets use the brand's colour variables and the site's typefaces only; the homepage's loads on the
  // homepage alone, the bar's on every page, both before standout.css.
  for (const file of ['flow.css', 'tabbar.css']) {
    const css = (await readFile(path.join(root, file), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(|font\s*:/i, file);
    assert.deepEqual([...new Set([...css.matchAll(/font-family:([^;}]+)/g)].map(m => m[1]))].filter(f => !/^var\(--(serif|sans)\)$/.test(f)), [], file);
  }
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = file => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  for (const [file, bar] of [['', true], ['collections/all', true], ['coaching/confirmation', true], ['contact', true], ['products/billet-cash', false], ['coaching', true], ['checkout', false], ['coaching/paiement', false], ['ar', true], ['ar/boutique', true], ['ar/coaching', true], ['ar/products/billet-cash', false], ['ar/checkout', false]]) {
    const html = await page(file);
    assert.equal(html.includes('<nav class="g-tabbar"'), bar, file);
    // The phone's header: the language, the networks, the clients' words and the basket, on every page.
    const header = html.match(/<div class="g-header-actions">([\s\S]*?)<\/div><nav class="g-shop-panel"/)[1];
    const order = ['g-lang-switch', 'g-social-menu', 'g-avis-link', 's-selection-toggle'].map(name => header.indexOf('class="' + name));
    assert.ok(order.every((at, i) => at > -1 && (i === 0 || at > order[i - 1])), file + ': ' + order.join(','));
    assert.equal(/<body data-page="[^"]*" class="g-tabbed">/.test(html), bar, file);
    assert.ok(html.includes('<link rel="stylesheet" href="/tabbar.css" /><link rel="stylesheet" href="/standout.css" />') && html.includes('<script defer src="/src/tabbar.js"></script>'), file);
    assert.equal(html.includes('href="/flow.css"'), file === '' || file === 'ar', file);
  }
  await access(path.join(root, 'dist/flow.css'));
  await access(path.join(root, 'dist/tabbar.css'));
  await access(path.join(root, 'dist/src/tabbar.js'));
  // The first screen's « Nouveautés » (since that night, on her photo) says how many new pieces there are and shows
  // their photos, and they are marked in the shop's row.
  const { newArrivals } = await import('../src/home-chapters.mjs');
  for (const id of newArrivals) assert.ok(catalog.products.some(p => p.id === id), id);
  const home = await page('');
  assert.ok(home.includes(`aria-label="Nouveautés : ${newArrivals.length} nouvelles pièces"`));
  assert.ok(home.includes(`<span class="h-new-words"><b>Nouveautés</b><small>${newArrivals.length} nouvelles pièces</small></span>`));
  assert.ok((await page('ar')).includes('<span class="h-new-words"><b>جديد المتجر</b><small>قطعتان جديدتان</small></span>'));
  for (const id of newArrivals) {
    const product = catalog.products.find(p => p.id === id);
    assert.ok(home.includes('<img src="' + product.images[product.coverImageIndex || 0].src.replace('/organized/', '/organized/480/') + '" alt="" width="96" height="96"'), id + ': its photo on the card');
  }
  assert.equal((home.match(/<span class="h-piece-new">/g) || []).length, newArrivals.length);
  assert.equal(((await page('ar')).match(/<span class="h-piece-new">/g) || []).length, newArrivals.length);
});

test("Rayda's two words of 16 December: she is what one sees in the leaf (a closer crop, no car), and the bottle is no longer a new piece", async () => {
  // « خلي الشكل و خلي تصويرتي فقط هي اللي ظاهرة من غير الكرهبة » and « القارورة موش حاجة جديدة عندي ».
  // Aymen: she doesn't mean to remove the car from the picture, but to put the focus on her: crop it.
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const page = file => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  const { newArrivals } = await import('../src/home-chapters.mjs');
  assert.deepEqual(newArrivals, ['billet-cash', 'livre-tajalliyati-2027']);
  await access(path.join(root, 'scripts/crop-portrait-for-leaf.py'));
  // The leaf's photo is a crop of hers, 622 by 864: it ends at x 686 of her photo, before the car (from x 692).
  const jpegSize = bytes => { for (let i = 2; i < bytes.length - 9;) { const marker = bytes[i + 1], length = bytes.readUInt16BE(i + 2); if (bytes[i] !== 0xff) return null; if (marker >= 0xc0 && marker <= 0xc2) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)]; i += 2 + length; } return null; };
  for (const file of ['assets/brand/rayda-feuille.jpg', 'dist/assets/brand/rayda-feuille.jpg']) assert.deepEqual(jpegSize(await readFile(path.join(root, file))), [622, 864], file);
  assert.deepEqual(jpegSize(await readFile(path.join(root, 'assets/brand/rayda.jpg'))), [1080, 1080], 'the whole portrait stays as it is');
  for (const lang of ['', 'ar']) {
    const home = await page(lang);
    // The leaf holds the closer crop; the two other places of the homepage keep her whole portrait.
    assert.match(home, /<div class="h-portrait-plate"><img src="\/assets\/brand\/rayda-feuille\.jpg" width="622" height="864" alt="[^"]+" fetchpriority="high" \/><\/div>/, lang);
    assert.equal((home.match(/\/assets\/brand\/rayda-feuille\.jpg/g) || []).length, 1, lang);
    assert.equal((home.match(/\/assets\/brand\/rayda\.jpg/g) || []).length, 2, lang);
    // The bottle stays in the row, without the mark; the card shows two photos, fanned round their middle.
    assert.match(home, /<li class="h-piece" data-piece data-groups="[a-z -]*"><article class="s-card" data-product-card="bouteille-amour"/, lang);
    const thumbs = home.match(/<span class="h-new-thumbs" aria-hidden="true" style="--n:2">((?:<img [^>]*>)+)<\/span>/);
    assert.ok(thumbs, lang);
    assert.equal(thumbs[1].match(/<img /g).length, 2, lang);
    assert.ok(!thumbs[1].includes('bouteille-amour'), lang);
  }
  for (const file of ['a-propos', 'accompagnement', 'vos-mots', 'ar/a-propos']) assert.ok(!(await page(file)).includes('rayda-feuille.jpg'), file);
  const flow = await readFile(path.join(root, 'flow.css'), 'utf8');
  // The framing: the crop at the frame's left, at one size, moved only by the slow drift; mirrored for no one.
  assert.ok(flow.includes('.h-portrait-plate img{position:absolute;top:-4.24%;left:0;width:auto;max-width:none;height:107.68%;object-fit:fill;transform:translateY(var(--drift,0px))}'));
  assert.doesNotMatch(flow, /\[dir="rtl"\] \.h-portrait-plate img/);
  assert.match(flow, /@media\(prefers-reduced-motion:reduce\)\{[^@]*\.h-portrait-plate img\{transform:none\}/);
  // On phones « Nouveautés » hangs from the frame's top, just under her hands (they end at 67.5 % of the frame).
  assert.match(flow.replace(/\/\*[\s\S]*?\*\//g, ''), /@media\(max-width:700px\)\{[^@]*\.h-new-card\{top:68\.8%;bottom:auto\}/);
  assert.match(flow, /\.h-new-thumbs\{--mid:calc\(\(var\(--n,3\) - 1\) \/ 2\);/);
  assert.equal((flow.match(/\(var\(--i,0\) - var\(--mid,1\)\)/g) || []).length, 5);
  assert.ok(!flow.includes('(var(--i,0) - 1)'));
});

test("« Qui est Rayda ? » is a story in five parts you move through with a button, every word of hers kept (15 December 2026, night)", async () => {
  // Aymen: « a section where you keep pressing a button to keep reading, so the reader is never bored ».
  const { raydaStory } = await import('../src/home-chapters.mjs');
  for (const [file, lang] of [['src/guidance-pages.mjs', 'fr'], ['src/guidance-pages-ar.mjs', 'ar']]) {
    const shell = await readFile(path.join(root, file), 'utf8');
    assert.ok(shell.includes("${raydaStory('" + lang + "', { eyebrow: "), file);
    assert.doesNotMatch(shell, /class="g-about h-chapter h-rayda"/, file + ': the old section of paragraphs is gone');
  }
  const story = raydaStory('fr', { eyebrow: 'E', title: 'T', quote: 'Q', mission: 'M', methodTitle: 'MT', methodText: 'MX', pillars: [['P1', 'X1', '<svg></svg>'], ['P2', 'X2', '<svg></svg>']], aboutHref: '/a-propos/', aboutLabel: 'A', picture: '/p.jpg', alt: 'alt' });
  assert.equal((story.match(/<li class="h-story-step" data-story-step /g) || []).length, 5, 'five parts');
  assert.equal((story.match(/<button type="button" class="h-story-leaf" data-story-go="\d"/g) || []).length, 5, 'five leaves on the stem');
  assert.ok(story.includes('<blockquote>Q</blockquote>') && story.includes('>M</p>') && story.includes('<h3>MT</h3>') && story.includes('<h3>P1</h3>') && story.includes('<h3>P2</h3>'));
  assert.ok(story.includes('data-story-stem hidden') && story.includes('data-story-nav hidden'), 'without scripts, the parts simply follow one another');
  assert.ok(story.includes('<button type="button" class="g-button h-story-next" data-story-next>Suivant <span aria-hidden="true">↗</span></button>'));
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const fr = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  for (const text of ['Passionnée par le savoir et fondatrice de la marque I$$OLATEJ depuis 2017… l’une de mes missions de vie est de vous aider à développer la meilleure version de vous-même.', 'Composer pour vous, pas pour tout le monde.', 'Chaque création Issolatej part d’un échange, pas d’un catalogue.', 'Une lecture unique à chaque personne', 'Des traditions anciennes, pensées pour aujourd’hui', 'Reiki, récitations coraniques, lecture énergétique', '<a class="g-button" href="/a-propos/">Découvrir son parcours <span aria-hidden="true">↗</span></a>']) assert.ok(fr.includes(text), text);
  const ar = await readFile(path.join(root, 'dist/ar/index.html'), 'utf8');
  for (const text of ['شغوفة بالمعرفة و صاحبة براند I$$OLATEJ منذ سنة 2017… من بين رسائلي في الحياة مساعدتك على تطوير نسختك.', 'نُركّب من أجلكم، لا من أجل الجميع.', 'قراءة فريدة لكل شخص', 'تقاليد قديمة، بروح اليوم', 'اكتشفوا مسارها']) assert.ok(ar.includes(text), text);
  const js = await readFile(path.join(root, 'src/home.js'), 'utf8');
  for (const piece of ["story.querySelector('[data-story-next]')", "storyShow(storyAt + 1)", "touchend", "ArrowRight", "IntersectionObserver"]) assert.ok(js.includes(piece), piece);
});

test("her photo as a whole leaf on its branch, nothing like an arch (15 December 2026, night)", async () => {
  // Aymen: « the photo in the very first section can be in the shape of a leaf … and surrounding it can be leaves »;
  // then, of a first try with a pointed top: it looked like a mihrab, and it should feel like a whole leaf, part of
  // the plant. The photo is masked to a whole leaf (pointed at both ends, tilted), drawn by a script in one box with
  // the line along its edge, its branch and the small leaves; decoration only, hidden from screen readers.
  const css = await readFile(path.join(root, 'flow.css'), 'utf8');
  const from = css.indexOf('1b. Her photo as a leaf, on its branch');
  const block = css.slice(from, css.indexOf('---------- 2. « Bienvenue', from));
  assert.ok(from > 0 && block.length > 500, 'the block is there');
  assert.doesNotMatch(css, /--leaf-top/, 'the pointed top is gone');
  assert.match(block, /\.h-portrait\{[^}]*aspect-ratio:100\/118/);
  assert.match(block, /\.h-portrait-plate\{[^}]*-webkit-mask:var\(--leaf-photo\)[^}]*mask:var\(--leaf-photo\)/);
  assert.match(block, /\[dir="rtl"\] \.h-portrait-plate\{-webkit-mask-image:var\(--leaf-photo-rtl\);mask-image:var\(--leaf-photo-rtl\)\}/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b|rgb\(|font:/i, 'only the site\'s colours, no font shorthand');
  assert.match(block, /@media\(prefers-reduced-motion:reduce\)\{\s*\.g-motion \.h-leaf-edge,\.g-motion \.h-leaf-branch,\.g-motion \.h-leaf-open,\.g-motion \.h-leaf-sway,\.g-motion \.h-branch,\.h-crown\.is-rustling \.h-leaf\{animation:none\}/);
  // The leaves sway in a layer of their own (a gust no longer starts the sway again), and the branch with them.
  assert.match(block, /\.g-motion \.h-leaf-sway\{animation:h-leaf-sway [^}]*infinite\}/);
  assert.match(block, /\.g-motion \.h-branch\{animation:h-branch-sway [^}]*infinite\}/);
  // « Voir la boutique » stays alive (Aymen: « keep the animation for the button »); no scroll cue, no green-only rule.
  assert.match(block, /\.g-motion \.h-front \.h-hero-shop\{animation:h-shop-swell 4\.6s [^}]*infinite\}/);
  assert.match(block, /\.h-front\.is-resting \.h-hero-shop,/);
  assert.match(block, /@media\(prefers-reduced-motion:reduce\)\{\s*\.g-motion \.h-front \.h-hero-shop,/);
  assert.doesNotMatch(css, /\.h-cue\b/);
  // On phones the first screen holds the photo, the title and « Voir la boutique » above the bar.
  assert.match(block, /\.h-front-lead\{order:1;margin-top:16px\}/);
  assert.match(block, /100svh - 370px/);
  const drawing = await import('../src/portrait-leaf.mjs');
  assert.deepEqual(drawing.leafBox, { width: 100, height: 118 });
  assert.ok(await access(path.join(root, 'scripts/draw-portrait-leaf.py')).then(() => true, () => false), 'the script that draws it');
  const { portraitStart } = await import('../src/home-chapters.mjs');
  const start = portraitStart();
  assert.ok(start.startsWith('<div class="h-portrait" style="--leaf-photo:url(data:image/svg+xml,'));
  assert.ok(start.includes('<div class="h-crown" aria-hidden="true"><svg class="h-crown-back" viewBox="0 0 100 118" aria-hidden="true" focusable="false"><path class="h-leaf-edge"'));
  assert.equal((start.match(/class="h-leaf g/g) || []).length, drawing.smallLeaves.length);
  assert.equal((start.match(/<g class="h-leaf-sway" /g) || []).length, drawing.smallLeaves.length);
  assert.equal((start.match(/<g class="h-branch" /g) || []).length, 2);
  assert.equal((start.match(/<svg class="h-crown-front"/g) || []).length, 1);
  assert.doesNotMatch(start, /url\(data:[^)]*['"(]/, 'the masks need no quotes or brackets');
  for (const lang of ['', 'ar/']) {
    const html = await readFile(path.join(root, 'dist', lang, 'index.html'), 'utf8');
    assert.ok(html.includes(start + '<div class="h-portrait-plate">'), (lang || 'fr') + ': her photo as a leaf on its branch');
  }
  const js = await readFile(path.join(root, 'src/home.js'), 'utf8');
  for (const piece of ["heroSection.querySelector('.h-crown')", "'--drift-back'", "'--drift-front'", 'rustle(crown, 180, 1900)']) assert.ok(js.includes(piece), piece);
});

test("the glass bar on computers too, a little larger (15 December 2026, night)", async () => {
  // Aymen: « let's try the Glass bar just like the phone and see how it looks like ». The same pane at every width (not
  // on a product's page, the coaching booking or the two pages where one pays); on computers 440 px wide, 22 px up.
  const css = await readFile(path.join(root, 'tabbar.css'), 'utf8');
  const bar = css.slice(css.indexOf('@media screen{'), css.indexOf('/* Where the browser can'));
  assert.ok(bar.includes('  /* The bar */') && bar.includes('.g-tabbar{--glass:') && bar.includes('body.g-tabbed{padding-bottom:'), 'the bar is styled at every width');
  assert.match(css, /@media\(min-width:701px\)\{\n  \.g-tabbar\{width:440px;bottom:22px\}/);
  for (const file of ['dist/index.html', 'dist/collections/all/index.html', 'dist/ar/index.html']) assert.ok((await readFile(path.join(root, file), 'utf8')).includes('class="g-tabbar'), file);
  assert.doesNotMatch(await readFile(path.join(root, 'dist/products/bracelet-bazi/index.html'), 'utf8'), /class="g-tabbar/);
});

test("the product page on computers: one order to read, a card to buy that follows, and a bar once it is out of sight (15 December 2026, night)", async () => {
  // Aymen: on a computer the product page was « a mess », with no button that follows: « this is the product, this is
  // what it does, this is what it will provide you with, this is the price, add to cart, buy, and insist on it ».
  const page = file => readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
  for (const [file, cart, buy] of [['products/bracelet-bazi', 'Ajouter au panier', 'Commander'], ['ar/products/bracelet-bazi', 'أضيفوها إلى السلة', 'اطلبوا الآن'], ['products/billet-cash', 'Ajouter au panier', 'Commander'], ['products/livre-tajalliyati-2027', 'Ajouter au panier', 'Commander']]) {
    const html = await page(file);
    // Two groups: what one needs to decide and buy, then what one reads while looking.
    const copy = html.slice(html.indexOf('<div class="s-product-copy">'), html.indexOf('class="s-story"') > 0 ? html.indexOf('class="s-story"') : html.indexOf('<section class="s-related"'));
    assert.ok(copy.startsWith('<div class="s-product-copy"><div class="s-buybox"><p class="g-eyebrow">'), file);
    const more = copy.indexOf('</div><div class="s-pdp-more">');
    assert.ok(more > 0, file + ': the reading group');
    const buybox = copy.slice(0, more), rest = copy.slice(more);
    for (const piece of ['<h1>', 'class="s-pitch"', 'class="s-price" data-price', 'data-product-form', 'class="s-buy-row"', 'class="s-trust-row"']) assert.ok(buybox.includes(piece), file + ': ' + piece);
    assert.ok(buybox.includes('class="s-benefits"') || buybox.includes('class="s-read-description"'), file + ': what the piece gives');
    for (const piece of ['class="s-pdp-steps"', 'class="s-pdp-links"']) assert.ok(rest.includes(piece) && !buybox.includes(piece), file + ': ' + piece);
    // The bar: the piece's photo and name, its price, « Ajouter au panier » and « Commander », inside the form.
    const bar = html.match(/<div class="s-mobile-buybar">(.*?)<\/div><\/form>/)[1];
    assert.match(bar, /^<span class="s-buybar-piece"><img src="\/assets\/products\/organized\/480\/[^"]+" alt="" width="100" height="100" loading="lazy" decoding="async" \/><span>[^<]+<\/span><\/span><strong data-price>[^<]+<\/strong>/, file);
    assert.ok(bar.includes('<button type="submit" class="s-add-secondary s-buybar-cart" data-intent="cart">' + cart + '</button><button type="submit" class="g-button" data-intent="buy" >' + buy + ' <span aria-hidden="true">↗</span></button>'), file);
    assert.ok(html.includes('<link rel="stylesheet" href="/buy.css" /><link rel="stylesheet" href="/tabbar.css" /><link rel="stylesheet" href="/standout.css" />'), file + ': its stylesheet, before the last two');
  }
  for (const file of ['', 'collections/all', 'coaching', 'checkout']) assert.ok(!(await page(file)).includes('href="/buy.css"'), file + ': only product pages load it');
  const css = (await readFile(path.join(root, 'buy.css'), 'utf8'));
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(bare, /#[0-9a-f]{3,8}\b|rgb\(|font\s*:/i, 'the site\'s colours, no font shorthand');
  assert.deepEqual([...new Set([...bare.matchAll(/font-family:([^;}]+)/g)].map(m => m[1]))].filter(f => !/^var\(--(serif|sans)\)$/.test(f)), []);
  // On computers the card follows the page and stops with its buttons in sight; the order one decides in.
  assert.match(bare, /@media\(min-width:1025px\)\{\s*\.s-pdp \.s-product-layout\{[^}]*grid-template-areas:"gallery buy" "more buy"/);
  assert.match(bare, /\.s-pdp \.s-buybox\{grid-area:buy;position:sticky;top:min\(96px,calc\(100vh - var\(--buybox-h,0px\) - 18px\)\)/);
  assert.match(bare, /\.s-pdp \.s-buybox>:is\(\.s-benefits,\.s-read-description\)\{order:1\}/);
  assert.match(bare, /\.s-pdp \.s-pdp-more \.s-story-steps\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  // The bar follows from 701 px, only while the buttons are out of sight; phones keep theirs (commerce.css).
  assert.match(bare, /\.s-buybar-piece,\.s-buybar-cart\{display:none\}/);
  assert.match(bare, /@media\(min-width:701px\)\{\s*\.s-pdp \.s-mobile-buybar\{display:flex;position:fixed;[^}]*visibility:hidden/);
  assert.match(bare, /\.s-pdp \.s-mobile-buybar\.is-following\{transform:none;visibility:visible/);
  assert.match(bare, /@media\(prefers-reduced-motion:reduce\)\{\s*\.s-pdp \.s-mobile-buybar,/);
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  for (const piece of ["buybar.classList.toggle('is-following', !entry.isIntersecting)", "buybox.style.setProperty('--buybox-h'"]) assert.ok(js.includes(piece), piece);
  await access(path.join(root, 'dist/buy.css'));
});
test("the header keeps its margins beside the language switch, at every width (16 December 2026)", async () => {
  // The header: the pair « FR / عر » is wider than the lone « عر » it replaced, and the French header ran past the screen
  // just above 1024 and 1100 px. It gives room where it was full, and keeps the same margin on both sides.
  const tab = (await readFile(path.join(root, 'tabbar.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(tab, /@media\(min-width:701px\)\{\.g-header \.g-header-actions>\.g-lang-switch\{padding-inline:8px\}\}/);
  assert.match(tab, /@media\(min-width:1025px\) and \(max-width:1060px\)\{\.g-header \.g-header-actions\{gap:6px\}\.g-header \.g-header-actions \.g-lang-switch svg\{display:none\}/);
  assert.match(tab, /@media\(min-width:1101px\) and \(max-width:1159px\)\{\.g-header-actions>\.s-selection-toggle \.g-control-word\{display:none\}/);
  assert.match(tab, /@media\(min-width:1241px\) and \(max-width:1248px\)\{\.g-header-actions \.g-social-toggle \.g-control-word\{display:none\}/);
});
test("the leaf is back around the card on computers (16 December 2026)", async () => {
  // Aymen: « there is no leaves in the background, which makes me believe that this is another website ». The card to
  // buy covered the leaf that used to stand behind the piece's name, and its lane stayed plain.
  const bare = (await readFile(path.join(root, 'buy.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  // One leaf on arrival: the page's behind the card and the card's own inside it, from the same corner at the same size.
  assert.match(bare, /\.s-pdp\{--lane-leaf:min\(470px,37vw\);--lane-rise:62px\}/);
  assert.match(bare, /\.s-pdp::before\{content:none\}/);
  assert.match(bare, /\.s-pdp \.s-product-layout::before,\.s-pdp \.s-product-layout::after,\.s-pdp \.s-buybox::before\{content:"";position:absolute;z-index:-1;pointer-events:none;aspect-ratio:420\/610;background:var\(--leaf-cream\) no-repeat center\/contain/);
  assert.match(bare, /\.s-pdp \.s-product-layout::before,\.s-pdp \.s-buybox::before\{top:calc\(var\(--lane-rise\) \* -1\);inset-inline-end:calc\(8px - min\(var\(--pdp-side\),240px\)\);width:var\(--lane-leaf\)\}/, 'the page leaf and the card leaf share their place and size');
  assert.match(bare, /\.s-pdp \.s-buybox\{overflow:hidden\}/);
  assert.match(bare, /\.s-pdp \.s-product-layout::after\{bottom:-40px;inset-inline-end:0;/, 'a second leaf at the foot of the lane');
  // They breathe together (one animation, one length, no delay), and rest for visitors who ask for less motion.
  assert.match(bare, /\.g-motion \.s-pdp \.s-product-layout::before,\.g-motion \.s-pdp \.s-buybox::before\{animation:b-leaf-breathe 11s /);
  assert.match(bare, /@media\(prefers-reduced-motion:reduce\)\{\s*\.g-motion \.s-pdp \.s-product-layout::before,\.g-motion \.s-pdp \.s-product-layout::after,\.g-motion \.s-pdp \.s-buybox::before\{animation:none\}/);
  // The client's word and the bar carry the leaf in their own tints; everything is mirrored in Arabic.
  assert.match(bare, /\.s-pdp \.s-pdp-more>\.s-pdp-review::after\{[^}]*background:var\(--leaf-deep\)/);
  assert.match(bare, /\.s-pdp \.s-mobile-buybar::before\{[^}]*background:var\(--leaf-forest\)/);
  assert.match(bare, /\[dir="rtl"\] \.s-pdp :is\(\.s-product-layout,\.s-buybox\)::before\{transform:scaleX\(-1\)\}/);
  assert.match(bare, /\[dir="rtl"\] \.s-pdp \.s-mobile-buybar::before\{transform:scaleX\(-1\)\}/);
});
test("the arrow is the site's own drawing on every device, never a phone's emoji (16 December 2026)", async () => {
  // Aymen, on an iPhone: the arrows of the pieces' cards and of the categories were blue emoji squares. The pages write
  // the arrow as U+2197, which no typeface of the site holds: each device chose its own. A one-glyph font now answers
  // for that character, drawn as the buttons' arrow, second in every font stack.
  const css = await readFile(path.join(root, 'guidance.css'), 'utf8');
  const tail = css.slice(css.indexOf("/* ---------- The site's arrow, as a character"));
  assert.ok(tail.length > 400 && css.trimEnd().endsWith('}'), 'appended at the end of guidance.css');
  const face = tail.match(/@font-face\{font-family:"Issolatej Arrow";src:url\("data:font\/woff2;base64,([A-Za-z0-9+/=]+)"\) format\("woff2"\),url\("\/assets\/brand\/issolatej-arrow\.woff2"\) format\("woff2"\);font-weight:100 900;font-style:normal;font-display:block;unicode-range:U\+2197\}/);
  assert.ok(face, 'one face, for that one character, inside the stylesheet with the file as a second source');
  // The file and the copy inside the stylesheet are the same font, and the build ships the file.
  const file = await readFile(path.join(root, 'assets/brand/issolatej-arrow.woff2'));
  assert.equal(Buffer.from(face[1], 'base64').compare(file), 0);
  assert.equal((await readFile(path.join(root, 'dist/assets/brand/issolatej-arrow.woff2'))).compare(file), 0);
  // Second in each stack, so the site's typefaces stay the first of every line (their metrics, their spacing).
  assert.match(tail, /:root\{--serif:"DM Serif Display","Issolatej Arrow",Georgia,serif;--sans:"Montserrat","Issolatej Arrow",Arial,sans-serif\}/);
  assert.match(tail, /\[dir="rtl"\]\{--sans:"Tajawal","Issolatej Arrow","Montserrat",Arial,sans-serif;--serif:"Markazi Text","Issolatej Arrow","DM Serif Display",Georgia,serif\}/);
  // No stylesheet names a typeface outside those stacks, so the arrow font is reached wherever an arrow is written.
  for (const sheet of ['commerce.css', 'polish.css', 'layers.css', 'emphasis.css', 'motion.css', 'header.css', 'leaf.css', 'coaching.css', 'phone.css', 'buy.css', 'home.css', 'flow.css', 'tabbar.css', 'standout.css', 'src/admin.css']) {
    const bare = (await readFile(path.join(root, sheet), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of bare.matchAll(/font-family:([^;}]+)/g)) assert.match(m[1], /var\(--(serif|sans)\)|inherit/, sheet + ': ' + m[1]);
    for (const m of bare.matchAll(/(?<![-\w])font:([^;}]+)/g)) assert.match(m[1], /var\(--(serif|sans)\)|inherit/, sheet + ': ' + m[1]);
  }
  // The arrow is the only character of the pages that a phone may draw as an emoji (© and ® stay text everywhere).
  const pictographs = new Set();
  for (const page of ['index.html', 'ar/index.html', 'collections/all/index.html', 'ar/boutique/index.html', 'products/bracelet-bazi/index.html', 'ar/products/bracelet-bazi/index.html', 'checkout/index.html', 'coaching/index.html', 'vos-mots/index.html', 'contact/index.html', 'admin/index.html']) {
    for (const ch of (await readFile(path.join(root, 'dist', page), 'utf8')).match(/\p{Extended_Pictographic}/gu) || []) pictographs.add(ch);
  }
  for (const script of ['src/commerce.js', 'src/coaching.js', 'src/admin-coaching.js']) for (const ch of (await readFile(path.join(root, script), 'utf8')).match(/\p{Extended_Pictographic}/gu) || []) pictographs.add(ch);
  assert.deepEqual([...pictographs].filter((ch) => !'↗©®'.includes(ch)), []);
  // A button's arrow sits in its round (a span), never bare in its label.
  for (const source of ['src/shop-pages.mjs', 'src/shop-pages-ar.mjs', 'src/commerce.js']) assert.doesNotMatch(await readFile(path.join(root, source), 'utf8'), /<(a|button)[^>]*class="[^"]*g-button[^"]*"[^>]*>[^<]*↗<\/\1>/, source);
});
test("the bar draws itself in while the page goes down, and comes back whole (16 December 2026)", async () => {
  // Aymen: « when I scroll down … the bar has to reduce in size to allow more content to be viewed … the length of the page ».
  const css = (await readFile(path.join(root, 'tabbar.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.g-tabbar\.is-compact \.g-tab\{min-height:34px;padding-block:3px\}/);
  assert.match(css, /\.g-tabbar\.is-compact \.g-tab>span\{max-height:0;margin-top:-3px;opacity:0\}/, 'its words go; they stay in the page for screen readers');
  assert.match(css, /\.g-tabbar\.is-compact\{border-radius:22px\}/, 'the pane itself only rounds a little more: its width and its place do not change');
  assert.doesNotMatch(css, /\.is-compact[^{]*\{[^}]*display:none/, 'nothing is removed');
  assert.match(css, /\.g-tabbar\.is-compact \.g-tab::after\{content:"";position:absolute;inset:-10px 0\}/, 'each icon keeps a finger\'s height');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\s*\.g-tabbar,\.g-tab,\.g-tab svg,\.g-tab>span,\.g-tab-pill::after\{transition:none\}/);
  const js = await readFile(path.join(root, 'src/tabbar.js'), 'utf8');
  for (const piece of ["bar.classList.toggle('is-compact', on)", "if (travelled > 28) compact(true);", "else if (travelled < -14) compact(false);", "if (y <= 24 || held || document.body.classList.contains('g-menu-open')) { travelled = 0; compact(false); return; }", "if (event.target.matches(':focus-visible')) compact(false);", "window.addEventListener('scroll', follow, { passive: true });"]) assert.ok(js.includes(piece), piece);
});
test("the checkout shows one step at a time, as the story of Rayda does (16 December 2026)", async () => {
  // Aymen: « make the buying experience … as smooth as possible, and learn from the section » that introduces Rayda.
  const js = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  const guide = js.slice(js.indexOf('// ---- The form, one step at a time'), js.indexOf('// The contact page (15 December 2026)'));
  assert.ok(guide.length > 3000);
  for (const piece of [
    "const order = ['you', 'delivery', 'piece', 'pay'];",
    "const applies = group => group === 'you' || group === 'pay' || boxes(group).some(el => !el.hidden);", // a group the basket does not need is not a step
    "const wrong = fieldsOf(here).find(el => !el.checkValidity());", // « Continuer » checks its step only
    "if (here !== list[list.length - 1]) { event.preventDefault(); proceed(); }", // Enter continues
    "selectionForm.addEventListener('invalid', event => {", // sending recalls the step of a field that refuses
    "nav.querySelector('[data-guide-next]').after(submit);", // « Confirmer » where « Continuer » was
    "<b data-checkout-grand-total></b>", // the amount in sight on the last step
    "selectionForm.classList.add('is-guided');"
  ]) assert.ok(guide.includes(piece), piece);
  for (const words of ['Continuer', 'Retour', 'Ensuite :', 'Total à régler', 'متابعة', 'رجوع', 'بعدها:', 'المبلغ الإجمالي']) assert.ok(guide.includes(words), words);
  const css = await readFile(path.join(root, 'commerce.css'), 'utf8');
  const block = css.slice(css.indexOf('/* ---------- The checkout, one step at a time')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(block, /\.s-checkout-form\.is-guided>\[data-guide\]:not\(\.is-here\)\{display:none\}/, 'without the script the whole form shows');
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b|rgb\(|font-family|font\s*:/i, 'the site\'s colours and typefaces');
  assert.match(block, /@media\(prefers-reduced-motion:reduce\)\{[^}]*\}\s*\.s-checkout-form\.is-stepping>\[data-guide\]\.is-here,\.s-checkout-form \.is-refused\{animation:none\}/);
  // The form's fields and their order did not change: the same names reach the shop function.
  const html = await readFile(path.join(root, 'dist/checkout/index.html'), 'utf8');
  assert.deepEqual([...html.slice(html.indexOf('data-selection-form')).matchAll(/<(?:input|textarea)[^>]* name="([^"]+)"/g)].map((m) => m[1]).filter((name, i, all) => all.indexOf(name) === i), ['name', 'phone', 'phoneConfirm', 'email', 'address', 'city', 'postalCode', 'birthDate', 'goals', 'studentName', 'studentBirthDate', 'payment', 'promoCode']);
  for (const page of ['checkout/index.html', 'ar/checkout/index.html']) assert.match(await readFile(path.join(root, 'dist', page), 'utf8'), /<button class="g-button" type="submit">[^<]+ <span aria-hidden="true">↗<\/span><\/button>/, page);
});

test("the menu does not repeat the bar: home, coaching and « all the shop » are left out where the bar shows (16 December 2026)", async () => {
  const css = await readFile(path.join(root, 'tabbar.css'), 'utf8');
  assert.ok(css.includes('.g-tabbed .g-menu-groups+a.g-button,.g-tabbed .g-menu-groups~nav>a[href="/"],.g-tabbed .g-menu-groups~nav>a[href="/ar/"],.g-tabbed .g-menu-groups~nav>a[href="/coaching/"],.g-tabbed .g-menu-groups~nav>a[href="/ar/coaching/"]{display:none}'));
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const [file, home, coaching] of [['', '/', '/coaching/'], ['ar', '/ar/', '/ar/coaching/']]) {
    const html = await readFile(path.join(root, 'dist', file, 'index.html'), 'utf8');
    assert.match(html, new RegExp('<ul class="g-menu-groups">[\\s\\S]*?</ul><a class="g-button" href="[^"]+">[^<]+<span aria-hidden="true">↗</span></a><nav aria-label="[^"]+"><a href="' + home + '">[^<]+</a><a href="' + coaching + '">'), file);
    assert.match(html, /<body[^>]*class="g-tabbed"/, file);
  }
  assert.doesNotMatch(await readFile(path.join(root, 'dist/products/collier-bazi/index.html'), 'utf8'), /<body[^>]*g-tabbed/);
});

test('no public page links to the admin: it opens from its own link only (17 December 2026)', async () => {
  for (const page of ['index.html', 'ar/index.html', 'products/bracelet-amour/index.html', 'ar/products/bracelet-amour/index.html', 'coaching/index.html', 'contact/index.html', 'checkout/index.html']) {
    const html = await readFile(path.join(root, 'dist', page), 'utf8');
    assert.equal(/href="\/admin/.test(html), false, page + ' links to the admin');
    assert.ok(html.includes('Réalisé par Ayman'), page + ' keeps the credit, as text');
  }
});

// ---- Meta's Pixel, for Rayda's adverts (22 December 2026; src/pixel.mjs, META_PIXEL_UPDATE.md) ----
const builtPages = async (dir = path.join(root, 'dist')) => (await Promise.all((await readdir(dir, { withFileTypes: true })).map((entry) => entry.isDirectory() ? (['assets', 'src'].includes(entry.name) ? [] : builtPages(path.join(dir, entry.name))) : entry.name === 'index.html' ? [path.relative(path.join(root, 'dist'), dir).split(path.sep).join('/')] : []))).flat();

test("Meta's Pixel: once on every public page, out of sight of the forms, and none where the address or the page is private", async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  let ordinary = 0;
  for (const page of await builtPages()) {
    const html = await readFile(path.join(root, 'dist', page, 'index.html'), 'utf8'), route = page.replace(/^ar(\/|$)/, '');
    assert.equal(html.split('</head>').length, 2, page + ": Base44 writes its scripts before the closing head tag and must find only one");
    const times = html.split('connect.facebook.net/en_US/fbevents.js').length - 1;
    if (page.startsWith('admin') || route === 'products/porte-cles-arbre-vie' || route === 'confidentialite') { assert.equal(times, 0, page); continue; }
    // The address of the first two holds the client's key; the third opens for the people who bought the session.
    if (['coaching/paiement', 'coaching/confirmation', 'formations/charger-vos-objectifs'].includes(route)) {
      assert.equal(times, 0, page);
      assert.ok(html.includes('<meta name="referrer" content="strict-origin" /><meta name="robots" content="noindex, nofollow" /></head>'), page + ' does not tell the next page where the visitor came from, nor the search engines that it exists');
      continue;
    }
    assert.equal(times, 1, page);
    const code = html.slice(html.indexOf('<!-- Meta Pixel Code -->'), html.indexOf('</head>'));
    assert.ok(/autoConfig', false, '1044710715381900'\);\\?n?\n?fbq\('init', '1044710715381900'\);\\?n?\n?fbq\('track', 'PageView'\);/.test(code), page + ': automatic collection off, then the Pixel and the page');
    assert.ok(code.includes("location.hostname") && code.includes("choice==='non'"), page + ': only on issolatej.com, and never after a no');
    // Where someone types their name, phone number, birth date or goals, the script runs in an empty frame, not in the page.
    const typed = /<(?:input|textarea)[^>]* name="(?:name|phone|email|address|birthDate|goals|message)"/.test(html);
    assert.equal(code.includes("document.createElement('iframe')"), typed, page + (typed ? ' has a form for personal details' : ' has none'));
    if (!typed) ordinary += 1;
  }
  assert.ok(ordinary > 80);
});

test('Meta is told the pieces and the totals, in a currency it knows, and nothing typed', async () => {
  const commerce = await readFile(path.join(root, 'src/commerce.js'), 'utf8');
  const told = [...commerce.matchAll(/tellMeta\('(\w+)', (\{[^\n]*?\})(?:, [^\n]*)?\);/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(told.map(([event]) => event).sort(), ['AddToCart', 'InitiateCheckout', 'Purchase', 'ViewContent']);
  assert.equal(told.find(([event]) => event === 'ViewContent')[1], "{ content_type: 'product', content_ids: [p.id] }", 'the piece looked at, and nothing more');
  for (const [event, data] of told) assert.doesNotMatch(data, /client|field\(|name:|phone|email|address|birth|goal|student|promo/i, event);
  assert.ok(commerce.includes("currency: 'EUR'") && commerce.includes('const EUR_PER_TND = 0.3;') && !commerce.includes("currency: 'TND'"), "Meta's script refuses the dinar");
  assert.ok(commerce.indexOf("tellMeta('Purchase'") < commerce.indexOf('items = [];\n    persist();') && commerce.indexOf("tellMeta('Purchase'") > commerce.indexOf('if (problems.length) refreshQuote();'), 'after the shop has taken the order, before the basket is emptied');
  const server = await readFile(path.join(root, 'base44/functions-src/shop.js'), 'utf8');
  assert.match(server, /return json\(\{ ok: true, number: r\.order\.number, total: r\.order\.total,/, "the order's answer always has its total, however it is paid");
});

test('every page says the adverts are measured and leads to the privacy page, where it can be switched off; Europe is asked first', async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  for (const page of ['', 'products/bracelet-amour', 'checkout', 'contact', 'ar', 'ar/checkout']) {
    const html = await readFile(path.join(root, 'dist', page, 'index.html'), 'utf8');
    assert.ok(html.includes(page.startsWith('ar') ? '· <a href="/ar/confidentialite/">الخصوصية</a></span>' : '· <a href="/confidentialite/">Confidentialité</a></span>'), page);
  }
  for (const page of ['confidentialite', 'ar/confidentialite']) {
    const html = await readFile(path.join(root, 'dist', page, 'index.html'), 'utf8');
    assert.ok(html.includes('role="switch"') && html.includes('src="/src/privacy.js"') && html.includes('href="/privacy.css"'), page);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
  }
  const { pixelHead } = await import('../src/pixel.mjs');
  const zones = new RegExp(pixelHead('').match(/asks:\/(.+)\/\.test\(zone\)/)[1]);
  for (const zone of ['Europe/Paris', 'Europe/Berlin', 'Atlantic/Canary', 'Indian/Reunion']) assert.ok(zones.test(zone), zone);
  for (const zone of ['Africa/Tunis', 'Africa/Algiers', 'America/Montreal', 'Asia/Dubai', 'UTC']) assert.ok(!zones.test(zone), zone);
  const choice = await readFile(path.join(root, 'src/privacy.js'), 'utf8');
  assert.ok(choice.includes('data-no>') && choice.includes('data-yes>') && choice.includes("'_fbp', '_fbc'"), 'two equal answers, and a no takes back the cookies');
});

test('each public page describes itself to Google, Facebook and WhatsApp: its own sentence, what the piece is, never what it brings (24 December 2026)', async () => {
  if (configContext.window.STORE_CONFIG.siteMode !== 'guidance') return;
  const { products, paths, pageDescription } = await import('../src/page-descriptions.mjs');
  assert.deepEqual(Object.keys(products).sort(), Array.from(catalog.products, (p) => p.id).sort(), 'one for each piece of the shop');
  assert.deepEqual(Object.keys(paths).sort(), Array.from(catalog.paths, (p) => p.slug).sort());
  for (const [id, both] of Object.entries(products)) for (const text of both) assert.doesNotMatch(text, /TND|د\.ت|énerg|Reiki|chargé|abondance|protection|طاق|ريكي|مشحون|حماية/i, id + ': the object, no price and no promise');
  const { readdir } = await import('node:fs/promises');
  const seen = { fr: new Map(), ar: new Map() };
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name); const rel = path.relative(path.join(root, 'dist'), full);
      if (entry.isDirectory()) { if (rel !== 'admin') await walk(full); continue; }
      if (entry.name !== 'index.html') continue;
      const html = await readFile(full, 'utf8');
      if (html.includes('http-equiv="refresh"')) continue;
      const found = [...html.matchAll(/<meta name="description" content="([^"]*)" \/>/g)].map((m) => m[1]);
      assert.equal(found.length, 1, rel);
      const lang = rel.startsWith('ar' + path.sep) ? 'ar' : 'fr';
      assert.ok(!seen[lang].has(found[0]), rel + ' says the same as ' + seen[lang].get(found[0]));
      assert.ok(found[0].length >= 40 && found[0].length <= 210, rel + ': ' + found[0].length);
      seen[lang].set(found[0], rel);
    }
  };
  await walk(path.join(root, 'dist'));
  assert.equal(seen.fr.size, 51); assert.equal(seen.ar.size, 51);
  // A piece added to the catalogue without its line never stops the shop from being published: it is described by its name.
  const more = { ...catalog, products: [...catalog.products, { id: 'nouvelle', slug: 'nouvelle', name: 'Nouvelle pièce' }] };
  assert.equal(pageDescription('fr', 'products/nouvelle', more), 'Nouvelle pièce. Livraison en Tunisie, paiement à la livraison ou par Wafa Cash.');
});
