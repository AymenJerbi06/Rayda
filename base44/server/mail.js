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
