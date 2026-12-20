// The e-mails Rayda receives, laid out like the shop (17 December 2026). Since that day her messages come by e-mail
// (the WhatsApp agent is switched off for now), and Aymen asked for them to look better than lines of plain text.
// The layout is read from the message's own text, the same text her agent would have sent: nothing is written twice.
//
// Base44's e-mail is HTML read in Gmail and phone apps, so: tables and inline styles only, no image to load, and the
// site's typefaces only where the reader has them (DM Serif Display and Montserrat, else Georgia and Arial).
//
// What a visitor typed arrives between ⟦ ⟧ (see notify.js). It is only ever written out as text: it never makes a row,
// a total, a heading, a link or a button. The layout is read from the shop's own words around it. The one link, the
// button, comes from the note under the message, which the site writes, never a visitor.

const FOREST = '#21362f', SAGE = '#a7ce9a', CREAM = '#ece6de', PAPER = '#fcf8f7', INK = '#23372f', MUTED = '#5d6a62', LINE = '#ddd5c9';
const SERIF = "'DM Serif Display',Georgia,'Times New Roman',serif";
const SANS = "Montserrat,'Segoe UI',Arial,Helvetica,sans-serif";
const font = (size, { weight = 400, family = SANS, line = 1.5, color = INK } = {}) =>
  `font-family:${family};font-size:${size}px;line-height:${line};font-weight:${weight};color:${color};`;
// The site's buttons and cards have two opposite corners rounded, like a leaf.
const leaf = r => `border-radius:${r}px ${Math.round(r / 4)}px ${r}px ${Math.round(r / 4)}px;`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The text cut into lines, each a list of pieces: the shop's words ({ ours }) and what a visitor typed ({ typed }).
// A line break inside ⟦ ⟧ (a message from the contact page, a note) stays inside its piece. A passage left open
// (a message cut at its length limit) stays typed to the end.
export function mailLines(text) {
  const lines = [[]];
  let typed = false, buf = '';
  const flush = () => { if (buf) lines[lines.length - 1].push(typed ? { typed: buf } : { ours: buf }); buf = ''; };
  for (const ch of String(text ?? '')) {
    if (ch === '\r') continue;
    if (ch === '⟦' && !typed) { flush(); typed = true; continue; }
    if (ch === '⟧' && typed) { flush(); typed = false; continue; }
    if (ch === '\n' && !typed) { flush(); lines.push([]); continue; }
    buf += ch;
  }
  flush();
  return lines;
}
const plain = line => line.map(p => p.ours ?? p.typed).join('');
const html = line => line.map(p => p.typed != null ? esc(p.typed).replace(/\n/g, '<br>') : esc(p.ours)).join('');
// « Label : value », only when the label and its colon are the shop's own words (the first piece, before any typed one).
function labelled(line) {
  const first = line[0];
  if (!first || first.ours == null) return null;
  const at = first.ours.indexOf(' : ');
  if (at <= 0) return null;
  const value = [{ ours: first.ours.slice(at + 3) }].concat(line.slice(1)).filter(p => (p.ours ?? p.typed) !== '');
  return { label: first.ours.slice(0, at).trim(), value };
}
// The first letter in capitals when it is the shop's word (« séance du 18/12 » → « Séance du 18/12 »).
const capital = line => line.length && line[0].ours != null
  ? [{ ours: line[0].ours.charAt(0).toUpperCase() + line[0].ours.slice(1) }].concat(line.slice(1)) : line;

// The message cut into blocks, in its order: the pieces ordered (« • »), the amounts, the payment, the details
// (« Label : value »), what a visitor wrote on its own line, and plain sentences.
function blocksOf(lines) {
  const blocks = [];
  const add = (type, item, together) => {
    const last = blocks[blocks.length - 1];
    if (together && last && last.type === type) last.items.push(item); else blocks.push({ type, items: [item] });
  };
  for (const line of lines) {
    const text = plain(line).trim();
    if (!text) { if (blocks.length && blocks[blocks.length - 1].type !== 'gap') blocks.push({ type: 'gap', items: [] }); continue; }
    if (line.length === 1 && line[0].typed != null) { add('quote', line, false); continue; }
    const first = line[0].ours ?? '';
    if (first.startsWith('• ') && line.every(p => p.ours != null)) { add('items', line, true); continue; }
    if (/^(Paiement|Payé)(\s|$)/.test(first)) { add('pay', line, false); continue; }
    const pair = labelled(line);
    if (pair && /^(Livraison|Total|Code promo)\b/.test(pair.label)) { add('money', pair, true); continue; }
    if (pair && pair.label.length <= 32 && !pair.label.startsWith('«')) { add('details', pair, true); continue; }
    add('text', line, false);
  }
  while (blocks.length && blocks[blocks.length - 1].type === 'gap') blocks.pop();
  return blocks;
}

// « • Collier BaZi complet (Composition sur mesure) × 1 : 320 TND »: the piece, its choice and quantity, its price.
// The week's numbers (« • Visites : 120 ») take the same rows.
function itemRow(line) {
  let left = plain(line).replace(/^•\s*/, ''), right = '';
  const at = left.lastIndexOf(' : ');
  if (at > 0) { right = left.slice(at + 3); left = left.slice(0, at); }
  let quantity = '';
  const times = left.lastIndexOf(' × ');
  if (times > 0) { quantity = left.slice(times + 3); left = left.slice(0, times); }
  let choice = '';
  const open = left.lastIndexOf(' (');
  if (open > 0 && left.endsWith(')')) { choice = left.slice(open + 2, -1); left = left.slice(0, open); }
  const under = [choice, quantity ? 'Quantité : ' + quantity : ''].filter(Boolean).join(' — ');
  return `<tr><td style="padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:top;">` +
    `<div style="${font(15, { weight: 600, line: 1.35 })}">${esc(left)}</div>` +
    (under ? `<div style="${font(13, { color: MUTED, line: 1.4 })}margin-top:3px;">${esc(under)}</div>` : '') +
    `</td><td align="right" style="padding:12px 0 12px 14px;border-bottom:1px solid ${LINE};vertical-align:top;white-space:nowrap;${font(15, { weight: 600, line: 1.35 })}">${esc(right)}</td></tr>`;
}
const table = rows => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${rows}</table>`;

function moneyRows(pairs) {
  return pairs.map(({ label, value }) => label === 'Total'
    ? `<tr><td style="padding:14px 0 0;${font(15, { weight: 600 })}">Total</td><td align="right" style="padding:14px 0 0;white-space:nowrap;${font(24, { family: SERIF, line: 1.1, color: FOREST })}">${html(value)}</td></tr>`
    : `<tr><td style="padding:10px 0 0;${font(14, { color: MUTED })}">${esc(label)}</td><td align="right" style="padding:10px 0 0;white-space:nowrap;${font(14, { color: MUTED })}">${html(value)}</td></tr>`).join('');
}

function renderBlock(block) {
  const top = 'margin-top:18px;';
  switch (block.type) {
    case 'gap': return '';
    case 'items': return `<div style="${top}">${table(block.items.map(itemRow).join(''))}</div>`;
    case 'money': return `<div style="margin-top:4px;">${table(moneyRows(block.items))}</div>`;
    case 'pay': {
      const pair = labelled(block.items[0]);
      const inner = pair
        ? `<div style="${font(15, { weight: 600, line: 1.4 })}">${esc(pair.label)}</div><div style="${font(14, { line: 1.5 })}margin-top:3px;">${html(capital(pair.value))}</div>`
        : `<div style="${font(15, { weight: 600, line: 1.4 })}">${html(block.items[0])}</div>`;
      return `<div style="${top}background:#e6efe0;${leaf(16)}padding:13px 16px;">${inner}</div>`;
    }
    case 'details': return `<div style="${top}">${table(block.items.map(({ label, value }) =>
      `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE};">` +
      `<div style="${font(12, { color: MUTED, line: 1.3 })}">${esc(label)}</div>` +
      `<div style="${font(15, { line: 1.45 })}margin-top:2px;">${html(value)}</div></td></tr>`).join(''))}</div>`;
    case 'quote': return `<div style="${top}background:${CREAM};border-left:3px solid ${SAGE};${leaf(14)}padding:14px 16px;${font(15, { line: 1.6 })}">${html(block.items[0])}</div>`;
    default: return `<div style="${top}${font(15, { line: 1.6 })}">${html(block.items[0])}</div>`;
  }
}

// What the button opens, named by the page of the admin it leads to.
function buttonLabel(url) {
  const page = (/\/admin\/([a-z]+)/.exec(url) || [])[1];
  return { orders: 'Ouvrir les commandes', products: 'Ouvrir le stock', coaching: 'Ouvrir le coaching', settings: 'Ouvrir les messages' }[page] || 'Ouvrir l’espace admin';
}
// The note under the message (the site's words): its sentences, and its link as a button. A link on a line of its
// own is the button; a note written before 17 December carries it inside the sentence, and still works.
function noteBlock(note) {
  const links = [], sentences = [];
  for (const raw of String(note ?? '').split('\n')) {
    let text = raw.trim();
    if (!text) continue;
    if (/^https:\/\/\S+$/.test(text)) { links.push(text); continue; }
    text = text.replace(/\s*:\s*(https:\/\/[^\s]+)\s*(—\s*)?/g, (_, url) => { links.push(url); return '. '; })
      .replace(/\.\s*$/, '.').replace(/\. (\p{Ll})/gu, (_, c) => '. ' + c.toUpperCase()).trim();
    sentences.push(text);
  }
  if (!sentences.length && !links.length) return '';
  const link = links.find(url => /^https:\/\/[^\s"'<>]+$/.test(url));
  const button = link
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:${sentences.length ? 14 : 0}px;"><tr><td style="background:${FOREST};${leaf(18)}">` +
      `<a href="${esc(link)}" style="display:inline-block;padding:13px 22px;${font(15, { weight: 600, line: 1.2, color: CREAM })}text-decoration:none;">${buttonLabel(link)}</a></td></tr></table>`
    : '';
  return `<div style="margin-top:24px;background:${CREAM};${leaf(20)}padding:18px;">` +
    sentences.map(s => `<div style="${font(14, { line: 1.55 })}">${esc(s)}</div>`).join('') + button + '</div>';
}

// The top of the e-mail: what kind of message, then what it is about, from its subject.
function heading(subject) {
  const line = mailLines(subject)[0] || [];
  const order = /^Nouvelle commande (IS-[A-Z0-9-]+)$/.exec(plain(line).trim());
  if (order && line.length === 1 && line[0].ours != null) return { kind: 'Nouvelle commande', title: esc(order[1]) };
  const pair = labelled(line);
  if (pair) return { kind: esc(pair.label), title: html(capital(pair.value)) };
  return { kind: '', title: html(line) };
}

// A line of text for the inbox's preview: the total and the payment of an order, else the first sentence.
function preview(blocks) {
  const total = blocks.find(b => b.type === 'money')?.items.find(p => p.label === 'Total');
  const pay = blocks.find(b => b.type === 'pay');
  const first = blocks.find(b => b.type === 'text' || b.type === 'items' || b.type === 'details');
  const parts = total ? ['Total ' + plain(total.value), pay ? plain(pay.items[0]) : '']
    : [first ? (first.type === 'details' ? first.items[0].label + ' : ' + plain(first.items[0].value) : plain(first.items[0])) : ''];
  return parts.filter(Boolean).join(' — ').replace(/^•\s*/, '').slice(0, 140);
}

// The whole e-mail: the brand on forest, the message on paper in a leaf-shaped card, the note and its button.
export function raydaMail({ subject = '', body = '', note = '' } = {}) {
  const top = heading(subject);
  const lines = mailLines(body);
  // An order's text starts with its own title (« Nouvelle commande IS-… »): it is the heading already.
  if (lines.length && plain(lines[0]).trim() === plain(mailLines(subject)[0] || []).trim()) lines.shift();
  const blocks = blocksOf(lines);
  const content = blocks.map(renderBlock).join('').replace(/^<div style="margin-top:18px;/, '<div style="');
  return `<div lang="fr" dir="ltr" style="margin:0;padding:0;background:${CREAM};">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${CREAM};">${esc(preview(blocks))}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${CREAM};border-collapse:collapse;"><tr><td align="center" style="padding:22px 12px 26px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;border-collapse:separate;">` +
    `<tr><td style="background:${FOREST};border-radius:30px 8px 0 0;padding:24px 26px 0;">` +
    `<div style="${font(24, { family: SERIF, line: 1, color: CREAM })}">Issolatej</div>` +
    `<div style="${font(11, { weight: 600, line: 1.3, color: SAGE })}letter-spacing:.14em;margin-top:6px;">LA BOUTIQUE DE RAYDA</div></td></tr>` +
    `<tr><td style="background:${FOREST};padding:22px 26px 28px;">` +
    (top.kind ? `<div><span style="display:inline-block;background:${SAGE};${leaf(12)}padding:6px 12px;${font(12, { weight: 600, line: 1.2, color: FOREST })}">${top.kind}</span></div>` : '') +
    `<div style="${font(28, { family: SERIF, line: 1.15, color: PAPER })}margin-top:${top.kind ? 12 : 0}px;">${top.title}</div></td></tr>` +
    `<tr><td style="background:${PAPER};border-radius:0 0 30px 8px;padding:24px 26px 26px;">${content}${noteBlock(note)}</td></tr>` +
    `<tr><td style="padding:16px 10px 0;text-align:center;${font(12, { color: MUTED })}">Envoyé par la boutique issolatej.com. Répondre à cet e-mail ne change rien sur le site.</td></tr>` +
    `</table></td></tr></table></div>`;
}

// ---------------------------------------------------------------- the client's PDF (20 December 2026)
// The e-mail a client gets with the PDF she bought, sent by Rayda from the admin's orders: the shop's layout, in the
// language she ordered in, a button that downloads each book, then her order (number, the book, total, payment, her
// name and phone, her e-mail). Every value comes from the order the site saved and is written out as text; the only
// links are the download addresses the server made for this order.
const PDF_WORDS = {
  fr: {
    dir: 'ltr', brand: 'LA BOUTIQUE DE RAYDA', label: 'Votre livre en PDF',
    subject: (book, number) => 'Votre livre ' + book + ' en PDF — commande ' + number,
    title: book => 'Votre livre ' + book + ' est prêt',
    titleMany: 'Vos livres sont prêts',
    hello: first => (first ? 'Bonjour ' + first + ',' : 'Bonjour,'),
    intro: 'Merci pour votre commande. Votre livre vous attend : appuyez sur le bouton pour le télécharger.',
    introMany: 'Merci pour votre commande. Vos livres vous attendent : appuyez sur chaque bouton pour les télécharger.',
    button: 'Télécharger mon livre (PDF)', buttonOf: name => 'Télécharger ' + name + ' (PDF)',
    file: size => 'Fichier PDF' + (size ? ' · ' + (Math.round(size / 104857.6) / 10).toString().replace('.', ',') + ' Mo' : ''),
    keep: 'Enregistrez-le sur votre téléphone ou votre ordinateur : vous pourrez l’ouvrir à tout moment, et l’imprimer si vous le souhaitez. Ce lien reste le vôtre : vous pourrez y revenir plus tard.',
    order: 'Votre commande', number: 'Commande', format: 'PDF', qty: 'Quantité', total: 'Total', client: 'Cliente', email: 'E-mail',
    pay: { wafacash: 'Paiement : Wafa Cash', paid_online: 'Paiement : en ligne', cash_on_delivery: 'Paiement à la livraison' },
    help: 'Une question ? Écrivez à Rayda depuis la page Contact du site : une réponse à cet e-mail ne lui parvient pas.',
    contact: 'Écrire à Rayda', foot: 'Envoyé par la boutique issolatej.com.',
    money: n => n + ' TND'
  },
  ar: {
    dir: 'rtl', brand: 'متجر رايدا', label: 'كتابك بصيغة PDF',
    subject: (book, number) => 'كتابك ' + book + ' بصيغة PDF — الطلب ' + number,
    title: book => 'كتابك ' + book + ' جاهز',
    titleMany: 'كتبك جاهزة',
    hello: first => (first ? 'مرحبًا ' + first + '،' : 'مرحبًا،'),
    intro: 'شكرًا على طلبك. كتابك في انتظارك: اضغط على الزر لتحميله.',
    introMany: 'شكرًا على طلبك. كتبك في انتظارك: اضغط على كل زر لتحميلها.',
    button: 'تحميل كتابي (PDF)', buttonOf: name => 'تحميل ' + name + ' (PDF)',
    file: size => 'ملف PDF' + (size ? ' · ' + (Math.round(size / 104857.6) / 10) + ' ميغابايت' : ''),
    keep: 'احفظه في هاتفك أو حاسوبك: يمكنك فتحه متى شئت، وطباعته إن رغبت. يبقى هذا الرابط لك، ويمكنك العودة إليه لاحقًا.',
    order: 'طلبك', number: 'رقم الطلب', format: 'PDF', qty: 'الكمية', total: 'المجموع', client: 'الطلب باسم', email: 'البريد الإلكتروني',
    pay: { wafacash: 'الدفع: وفا كاش', paid_online: 'الدفع: عبر الإنترنت', cash_on_delivery: 'الدفع عند الاستلام' },
    help: 'لأي سؤال، راسلوا رايدا من صفحة التواصل في الموقع: الرد على هذا البريد لا يصلها.',
    contact: 'راسلوا رايدا', foot: 'أُرسل من متجر issolatej.com.',
    money: n => n + ' د.ت'
  }
};
const firstName = name => String(name ?? '').trim().split(/\s+/)[0] || '';
const bookName = (item, lang) => (lang === 'ar' && item.nameAr ? item.nameAr : item.name || item.productId || '');
// The book's name as a title: « Livre « Tajalliyati 2027 » » reads « Tajalliyati 2027 » after « Votre livre »
// (in Arabic «تجلياتي 2027», without the spaces).
const bookTitle = (item, lang) => {
  const name = bookName(item, lang);
  const inner = /«\s*([^»]+?)\s*»/.exec(name);
  // Kept on one line (non-breaking spaces), as French typography wants inside « ».
  return inner ? (lang === 'ar' ? '«' + inner[1] + '»' : '«\u00a0' + inner[1].replace(/ /g, '\u00a0') + '\u00a0»') : name;
};

// { subject, html, text } for an order and its books: [{ item, link, size }] (item: the order's line, with nameAr).
export function pdfMail({ order = {}, books = [], lang = 'fr', origin = '' } = {}) {
  const W = PDF_WORDS[lang === 'ar' ? 'ar' : 'fr'];
  const rtl = W.dir === 'rtl', align = rtl ? 'right' : 'left', end = rtl ? 'left' : 'right';
  const one = books.length === 1;
  const subject = W.subject(one ? bookTitle(books[0].item, lang) : books.map(b => bookTitle(b.item, lang)).join(', '), String(order.number || ''));
  const title = one ? W.title(bookTitle(books[0].item, lang)) : W.titleMany;
  const contactUrl = origin ? origin + (rtl ? '/ar/contact/' : '/contact/') : '';
  const safeLink = url => (/^https?:\/\/[^\s"'<>]+$/.test(url) ? url : '');
  const button = (url, label) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:${FOREST};${leaf(20)}">` +
    `<a href="${esc(url)}" style="display:inline-block;padding:16px 26px;${font(16, { weight: 700, line: 1.25, color: CREAM })}text-decoration:none;">${esc(label)}</a></td></tr></table>`;
  const downloads = books.map(b => {
    const url = safeLink(b.link);
    return `<div style="margin-top:20px;text-align:center;">${url ? button(url, one ? W.button : W.buttonOf(bookTitle(b.item, lang))) : ''}` +
      `<div style="${font(12, { color: MUTED, line: 1.4 })}margin-top:8px;">${esc(W.file(b.size))}</div></div>`;
  }).join('');
  const total = order.total != null ? W.money(order.total) : '';
  const rows = books.map(({ item }) => `<tr><td style="padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:top;text-align:${align};">` +
    `<div style="${font(15, { weight: 600, line: 1.35 })}">${esc(bookName(item, lang))}</div>` +
    `<div style="${font(13, { color: MUTED, line: 1.4 })}margin-top:3px;">${esc(W.format + ' — ' + W.qty + (rtl ? ': ' : ' : ') + (item.qty || 1))}</div></td>` +
    `<td align="${end}" style="padding:12px 0;padding-${rtl ? 'right' : 'left'}:14px;border-bottom:1px solid ${LINE};vertical-align:top;white-space:nowrap;${font(15, { weight: 600, line: 1.35 })}">${esc(item.price != null ? W.money(item.price * (item.qty || 1)) : '')}</td></tr>`).join('');
  const totalRow = total ? `<tr><td style="padding:14px 0 0;text-align:${align};${font(15, { weight: 600 })}">${esc(W.total)}</td><td align="${end}" style="padding:14px 0 0;white-space:nowrap;${font(24, { family: SERIF, line: 1.1, color: FOREST })}">${esc(total)}</td></tr>` : '';
  const pay = W.pay[order.payment] || '';
  // A detail's value arrives written out already (valueHtml): the phone and the e-mail stay left to right in Arabic too.
  const detail = (label, valueHtml) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE};text-align:${align};">` +
    `<div style="${font(12, { color: MUTED, line: 1.3 })}">${esc(label)}</div><div style="${font(15, { line: 1.45 })}margin-top:2px;">${valueHtml}</div></td></tr>`;
  const ltr = value => `<span dir="ltr" style="unicode-bidi:embed;">${esc(value)}</span>`;
  const name = String(order.name || '').trim(), phone = String(order.phone || '').trim();
  const clientLine = [name, phone].filter(Boolean).join(' · ');
  const clientHtml = [name ? `<span dir="auto">${esc(name)}</span>` : '', phone ? ltr(phone) : ''].filter(Boolean).join(' · ');
  const details = detail(W.number, ltr(String(order.number || ''))) + (clientLine ? detail(W.client, clientHtml) : '') + (order.email ? detail(W.email, ltr(String(order.email))) : '');
  const help = `<div style="margin-top:24px;background:${CREAM};${leaf(20)}padding:18px;text-align:${align};"><div style="${font(14, { line: 1.55 })}">${esc(W.help)}</div>` +
    (contactUrl ? `<div style="margin-top:10px;"><a href="${esc(contactUrl)}" style="${font(14, { weight: 600, color: FOREST })}text-decoration:underline;">${esc(W.contact)}</a></div>` : '') + '</div>';
  const html = `<div lang="${lang === 'ar' ? 'ar' : 'fr'}" dir="${W.dir}" style="margin:0;padding:0;background:${CREAM};">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${CREAM};">${esc(title)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${CREAM};border-collapse:collapse;"><tr><td align="center" style="padding:22px 12px 26px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;border-collapse:separate;">` +
    `<tr><td style="background:${FOREST};border-radius:${rtl ? '8px 30px 0 0' : '30px 8px 0 0'};padding:24px 26px 0;text-align:${align};">` +
    `<div style="${font(24, { family: SERIF, line: 1, color: CREAM })}">Issolatej</div>` +
    `<div style="${font(11, { weight: 600, line: 1.3, color: SAGE })}letter-spacing:${rtl ? '0' : '.14em'};margin-top:6px;">${esc(W.brand)}</div></td></tr>` +
    `<tr><td style="background:${FOREST};padding:22px 26px 28px;text-align:${align};">` +
    `<div><span style="display:inline-block;background:${SAGE};${leaf(12)}padding:6px 12px;${font(12, { weight: 600, line: 1.2, color: FOREST })}">${esc(W.label)}</span></div>` +
    `<div style="${font(28, { family: SERIF, line: 1.2, color: PAPER })}margin-top:12px;">${esc(title)}</div></td></tr>` +
    `<tr><td style="background:${PAPER};border-radius:${rtl ? '0 0 8px 30px' : '0 0 30px 8px'};padding:26px 26px 26px;text-align:${align};">` +
    `<div style="${font(16, { weight: 600, line: 1.5 })}" dir="auto">${esc(W.hello(firstName(order.name)))}</div>` +
    `<div style="${font(15, { line: 1.6 })}margin-top:8px;">${esc(one ? W.intro : W.introMany)}</div>` +
    downloads +
    `<div style="${font(13, { color: MUTED, line: 1.55 })}margin-top:16px;">${esc(W.keep)}</div>` +
    `<div style="margin-top:26px;${font(12, { weight: 600, color: MUTED, line: 1.3 })}letter-spacing:${rtl ? '0' : '.08em'};">${esc(rtl ? W.order : W.order.toUpperCase())}</div>` +
    `<div style="margin-top:4px;">${table(rows + totalRow)}</div>` +
    (pay ? `<div style="margin-top:18px;background:#e6efe0;${leaf(16)}padding:13px 16px;${font(14, { weight: 600, line: 1.4 })}">${esc(pay)}</div>` : '') +
    `<div style="margin-top:8px;">${table(details)}</div>` + help + `</td></tr>` +
    `<tr><td style="padding:16px 10px 0;text-align:center;${font(12, { color: MUTED })}">${esc(W.foot)}</td></tr>` +
    `</table></td></tr></table></div>`;
  const text = [W.hello(firstName(order.name)), '', one ? W.intro : W.introMany, '']
    .concat(books.map(b => (one ? W.button : W.buttonOf(bookTitle(b.item, lang))) + ' : ' + b.link))
    .concat(['', W.keep, '', W.number + ' : ' + (order.number || ''), books.map(({ item }) => bookName(item, lang) + ' — ' + W.format + ' × ' + (item.qty || 1)).join('\n'),
      total ? W.total + ' : ' + total : '', pay, clientLine ? W.client + ' : ' + clientLine : '', order.email ? W.email + ' : ' + order.email : '', '', W.help + (contactUrl ? ' ' + contactUrl : '')])
    .filter(line => line !== undefined).join('\n');
  return { subject, html, text };
}
