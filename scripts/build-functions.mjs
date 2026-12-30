// Writes Base44's backend functions (base44/functions/<name>/entry.ts) from the shared rules, so the server runs the
// very code the site and the tests run. Each entry is self-contained: the modules below are inlined, each in its own
// scope, and the catalog is embedded. Run after changing src/*-core.js, base44/server/*.js or the catalog:
//   node scripts/build-functions.mjs
// Also writes the site's worker (base44/site-worker/index.js), which shares the reading of a session's film.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { productsAr } from '../src/catalog-ar.mjs';
import { sessionProducts } from '../src/sessions.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// In the order they run: a module comes after the ones it imports (notify.js before shop.js and coaching.js, which
// mark what visitors typed with its helpers).
const MODULES = ['src/commerce-core.js', 'src/shop-core.js', 'src/coaching-core.js', 'base44/server/mail.js', 'base44/server/notify.js', 'base44/server/stream.js', 'base44/server/seance.js', 'base44/server/shop.js', 'base44/server/coaching.js', 'base44/server/admin.js', 'base44/server/stats.js', 'base44/server/assistant.js'];

function inline(file) {
  let code = readFileSync(path.join(root, file), 'utf8');
  const exported = [];
  code = code.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';\s*$/gm, (_, names, from) => {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), from));
    if (!MODULES.includes(target)) throw new Error(file + ' imports ' + from + ', which is not inlined');
    if (MODULES.indexOf(target) > MODULES.indexOf(file)) throw new Error(file + ' imports ' + from + ', which runs after it: move it up in MODULES');
    return 'const {' + names.replace(/\s+as\s+/g, ': ') + '} = __mods[' + JSON.stringify(target) + '];';
  });
  if (/^\s*import\s/m.test(code)) throw new Error(file + ' has an import this script cannot inline');
  code = code.replace(/^export\s+(async\s+function|function|const|let)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => { exported.push(name); return kind + ' ' + name; });
  if (/^export\s/m.test(code)) throw new Error(file + ' has an export this script cannot inline');
  return '__mods[' + JSON.stringify(file) + '] = (() => {\n' + code + '\nreturn { ' + exported.join(', ') + ' };\n})();\n';
}

function catalog() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(path.join(root, 'src/catalog.js'), 'utf8'), sandbox);
  const list = sandbox.window.STORE_CATALOG.products || sandbox.window.STORE_CATALOG;
  // `student`: the book « Votre excellence est votre choix » asks for the student's first name and birth date.
  // `nameAr`: the piece's Arabic name (src/catalog-ar.mjs), for the e-mails of clients who ordered in Arabic.
  // The sessions in video are sold here only (not in the shop's catalogue): their price is Rayda's, in the admin.
  return list.map(({ id, name, custom, student, price, variantPrices, formatPrices, options, availability }) =>
    ({ id, name, nameAr: productsAr[id]?.name, custom, student, price, variantPrices, formatPrices, options, availability })).concat(sessionProducts);
}

const bundle = '// ---- shared rules, inlined from the repository (do not edit here; edit the sources and rebuild)\nconst __mods = {};\n' +
  MODULES.map(inline).join('\n') +
  '\nconst CATALOG = ' + JSON.stringify(catalog()) + ';\n';

const header = name => `// Base44 backend function « ${name} », written by scripts/build-functions.mjs from base44/functions-src/${name}.js.
// Do not edit: change the sources and run the script again.
import { createClientFromRequest } from "npm:@base44/sdk";
import { secrets, waitUntil } from "base44:runtime";
`;

const adapter = readFileSync(path.join(root, 'base44/functions-src/_adapter.js'), 'utf8');
for (const name of ['shop', 'admin', 'assistant', 'coaching', 'weeklyReport', 'agendaReminder', 'notifyWatchdog', 'livre', 'seance']) {
  const handler = readFileSync(path.join(root, 'base44/functions-src', name + '.js'), 'utf8');
  const out = header(name) + bundle + '\n' + adapter + '\n' + handler;
  mkdirSync(path.join(root, 'base44/functions', name), { recursive: true });
  writeFileSync(path.join(root, 'base44/functions', name, 'entry.ts'), out);
  console.log('base44/functions/' + name + '/entry.ts', Math.round(out.length / 1024) + ' KB');
}

// The worker is one file (Base44 uploads only that one): the film's reading first, without its exports.
const stream = readFileSync(path.join(root, 'base44/server/stream.js'), 'utf8').replace(/^export\s+/gm, '');
const worker = readFileSync(path.join(root, 'base44/functions-src/_worker.js'), 'utf8');
writeFileSync(path.join(root, 'base44/site-worker/index.js'), '// Written by scripts/build-functions.mjs from base44/functions-src/_worker.js and base44/server/stream.js. Do not edit:\n// change the sources and run the script again.\n' + stream + '\n' + worker);
console.log('base44/site-worker/index.js');
