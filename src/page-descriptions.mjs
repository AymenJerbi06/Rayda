// The line Google, Facebook and WhatsApp show under a page's title (<meta name="description">); visitors never see it on the page.
// Until 24 December 2026 every page, down to the car pendants, carried the same sentence about Rayda's approach. Each page now says
// what it is: the piece itself (its material, its shape, what is printed on it), then delivery and payment. Only facts the page
// already gives, no price (Rayda changes them in the admin), nothing about what a piece brings: that is told on the page, in her words.
import { collectionsAr, productsAr } from './catalog-ar.mjs';

const ORDER = {
  fr: 'Livraison en Tunisie, paiement à la livraison ou par Wafa Cash.',
  ar: 'التوصيل في تونس، والدفع عند الاستلام أو عبر وفا كاش.'
};

export const products = {
  'bracelet-bazi': ['Un bracelet en pierres, composé par Rayda selon votre carte BaZi.', 'سوار من الأحجار تركّبه رايدا حسب خريطة البازي الخاصة بكم.'],
  'collier-bazi': ['Un collier complet, composé par Rayda selon votre carte BaZi.', 'قلادة كاملة تركّبها رايدا حسب خريطة البازي الخاصة بكم.'],
  'bracelet-amour': ['Un bracelet en quartz rose, de la collection Amour de Rayda.', 'سوار من الكوارتز الوردي، من مجموعة الحب لرايدا.'],
  'porte-cles-pierre': ['Un porte-clés en pierres d’environ 11 cm, composé selon votre carte BaZi.', 'حامل مفاتيح من الأحجار طوله 11 سم تقريبًا، حسب خريطة البازي الخاصة بكم.'],
  'portefeuille-hafidha': ['Un portefeuille en cuir naturel de 19,5 × 11 cm, dont la couleur est choisie selon votre carte BaZi.', 'محفظة من الجلد الطبيعي، 19,5 × 11 سم، يُختار لونها حسب خريطة البازي الخاصة بكم.'],
  'carte-million-dollar': ['Une carte dorée à glisser dans votre portefeuille ou à poser sur votre bureau, en deux tailles.', 'كرت ذهبي تضعونه في محفظتكم أو على مكتبكم، بمقاسين.'],
  'billet-cash': ['« Le Cash », de 17,5 × 7 cm, à glisser dans votre portefeuille.', '«الكاش»، 17,5 × 7 سم، لتضعوه في محفظتكم.'],
  'decor-abondance': ['Un décor en acrylique miroir doré de 21 × 11 cm, qui réunit le dollar, la couronne et l’infini.', 'ديكور ذهبي يجمع رمز الدولار والتاج الملكي ورمز اللانهاية.'],
  'cle-de-vie': ['La Clé de Vie dorée (Ankh), à poser sur votre bureau ou chez vous.', 'مفتاح الحياة الذهبي (العنخ)، لمكتبكم أو لمنزلكم.'],
  'fleur-de-vie': ['Un décor doré Fleur de Vie pour votre salon, votre bureau ou votre coin méditation.', 'ديكور زهرة الحياة الذهبي لغرفة المعيشة أو المكتب أو ركن التأمل.'],
  'pendentif-voiture-fleur': ['Un pendentif doré Fleur de Vie, à suspendre au rétroviseur.', 'تعليقة ذهبية بزهرة الحياة لمرآة السيارة.'],
  'pendentif-voiture-ankh': ['Un pendentif doré Clé de Vie, à suspendre au rétroviseur.', 'تعليقة ذهبية بمفتاح الحياة لمرآة السيارة.'],
  'livre-tajalliyati-2027': ['Le livre de Rayda pour toute l’année 2027 : des exercices et des espaces pour écrire, mois après mois. Imprimé ou en PDF.', 'كتاب رايدا لسنة 2027 كاملة: تمارين ومساحات للكتابة، شهرًا بعد شهر. مطبوع أو بنسخة PDF.'],
  'livre-excellence': ['Le livre d’exercices de Rayda pour réussir à l’école, en trois éditions : primaire, collège et lycée, baccalauréat.', 'كتاب تمارين من رايدا للتألق في الدراسة، بثلاث طبعات: الابتدائي، الإعدادي والثانوي، الباكالوريا.'],
  'accessoires-apprentissage': ['Un bracelet ou un collier en pierres pour accompagner les études, préparé par Rayda à partir de votre date de naissance.', 'سوار أو قلادة من الأحجار لمرافقة الدراسة، تحضّرها رايدا انطلاقًا من تاريخ ميلادكم.'],
  'bouteille-verre': ['Une bouteille d’eau en verre d’un litre, imprimée de versets du Coran et d’affirmations positives, pour accompagner les études.', 'قارورة ماء من البلور بسعة لتر، عليها آيات قرآنية وتوكيدات إيجابية، لمرافقة الدراسة.'],
  'collier-cle': ['Un collier doré en acier inoxydable, avec un pendentif clé serti de petites pierres brillantes.', 'قلادة ذهبية اللون من الفولاذ المقاوم للصدإ، بمفتاح مرصّع بأحجار صغيرة لامعة.'],
  'pieces-feng-shui': ['Trois pièces chinoises à trou carré, nouées d’un fil rouge : un objet Feng Shui.', 'ثلاث قطع نقدية صينية بثقب مربع، مربوطة بخيط أحمر: من منتجات الفنج شوي.'],
  'grenouille-fortune': ['Une grenouille de la fortune dorée (Chan Chu) en résine, assise sur des pièces, une pièce dans la bouche.', 'ضفدع المال الذهبي (تشان تشو) من الراتنج، يجلس على كومة من العملات ويحمل في فمه عملة.'],
  'trophee-amour': ['Deux cygnes en miroir doré dont les cous dessinent un cœur, à poser dans la chambre ou le salon.', 'بجعتان بلون ذهبي مرآوي تشكّل رقبتاهما قلبًا، لغرفة النوم أو مساحة المعيشة.'],
  'bouteille-amour': ['Une bouteille d’eau en verre d’un litre, imprimée en rouge de versets du Coran, des Beaux Noms d’Allah et de symboles.', 'قارورة ماء من البلور بسعة لتر، عليها باللون الأحمر آيات قرآنية وأسماء الله الحسنى ورموز.'],
  'porte-cles-amour': ['Un porte-clés au disque blanc nacré, orné de feuilles dorées, de deux cygnes dorés et de deux cœurs rouges.', 'حامل مفاتيح بقرص أبيض صدفي مزيّن بأوراق ذهبية وبجعتين ذهبيتين وقلبين أحمرين.'],
  'porte-cles-chance': ['Un porte-clés au disque blanc nacré, orné de feuilles dorées et d’une croix ankh dorée.', 'حامل مفاتيح بقرص أبيض صدفي مزيّن بأوراق ذهبية وبمفتاح الحياة (عنخ) ذهبي.'],
  'porte-cles-voyage': ['Un porte-clés au disque blanc nacré, orné de feuilles dorées, d’un globe et d’un avion dorés.', 'حامل مفاتيح بقرص أبيض صدفي مزيّن بأوراق ذهبية وبكرة أرضية وطائرة ذهبيتين.'],
  'porte-cles-protection': ['Un porte-clés au disque blanc nacré, orné de feuilles dorées et d’une Fleur de Vie cerclée d’or.', 'حامل مفاتيح بقرص أبيض صدفي مزيّن بأوراق ذهبية وبزهرة الحياة في دائرة ذهبية.']
};

export const paths = {
  etudes: ['La collection Excellence scolaire de Rayda, pour les élèves et les étudiants : son livre, les accessoires d’étude et la bouteille d’eau en verre.', 'مجموعة التألق العلمي لرايدا، للتلاميذ والطلبة: كتابها وأكسسوارات التعلم وقارورة الماء من البلور.'],
  abondance: ['La collection Abondance de Rayda : le portefeuille Hafidha El Mel, la carte Million Dollar, le décor doré, le collier Clé et les objets Feng Shui.', 'مجموعة الوفرة لرايدا: حافظة المال، وبطاقة مليون دولار، والديكور الذهبي، وقلادة المفتاح، وقطع الفنج شوي.'],
  amour: ['La collection Amour de Rayda : le Trophée d’Amour, la Bouteille de l’Amour, le porte-clés Amour et le bracelet en quartz rose.', 'مجموعة الحب لرايدا: رمز الحب، وقارورة الحب، وميدالية الحب، وسوار الكوارتز الوردي.']
};

const pages = {
  '': ['Bijoux, portefeuilles, livres et objets dorés de Rayda, fondatrice d’Issolatej. ' + ORDER.fr, 'مجوهرات ومحافظ وكتب وقطع ذهبية من رايدا، مؤسسة Issolatej. ' + ORDER.ar],
  'a-propos': ['Qui est Rayda, la fondatrice d’Issolatej : ses créations, sa façon de travailler et le premier échange avec elle.', 'من هي رايدا، مؤسسة Issolatej: إبداعاتها وطريقة عملها والحوار الأول معها.'],
  accompagnement: ['Du premier échange à votre pièce personnalisée : comment se passe une création avec Rayda, étape par étape.', 'من الحوار الأول إلى قطعتكم الخاصة: كيف يتم العمل مع رايدا، خطوة بخطوة.'],
  contact: ['Écrivez à Rayda depuis le site : une question, une envie de création, une pièce qui vous plaît. Elle vous répond au téléphone ou par e-mail.', 'اكتبوا لرايدا من الموقع: سؤال، فكرة، أو قطعة أعجبتكم. تجيبكم عبر الهاتف أو البريد الإلكتروني.'],
  'vos-mots': ['Les messages de clientes d’Issolatej, cités mot pour mot en arabe, avec la traduction française et la capture d’écran de chacun.', 'رسائل زبائن Issolatej كما كتبوها حرفيًا، مع صورة كل رسالة.'],
  boutique: [null, 'كل قطع Issolatej في مكان واحد: أساور وقلائد ومحافظ وكتب وقطع ذهبية. ' + ORDER.ar],
  checkout: ['Votre panier Issolatej : vos pièces, la livraison en Tunisie et le paiement, à la livraison ou par Wafa Cash.', 'سلتكم في Issolatej: قطعكم، والتوصيل في تونس، والدفع عند الاستلام أو عبر وفا كاش.'],
  coaching: ['Demandez une séance individuelle d’une heure et demie avec Rayda, le jour et l’heure qui vous conviennent. Paiement par Wafa Cash.', 'اطلبوا جلسة فردية مدتها ساعة ونصف مع رايدا، في اليوم والساعة المناسبين لكم. الدفع عبر وفا كاش.'],
  'coaching/paiement': ['Votre demande de séance avec Rayda, et comment la régler par Wafa Cash.', 'طلب جلستكم مع رايدا، وكيفية دفعها عبر وفا كاش.'],
  'coaching/confirmation': ['Votre séance avec Rayda : le jour, l’heure et la suite.', 'جلستكم مع رايدا: اليوم والساعة وما يليها.'],
  formations: ['La séance en vidéo de Rayda, « Charger vos objectifs », à suivre chez vous, à votre rythme. Paiement par Wafa Cash.', '«جلسة شحن الأهداف» مع رايدا بالفيديو، من بيوتكم وعلى إيقاعكم. الدفع عبر وفا كاش.'],
  'formations/charger-vos-objectifs': ['Votre séance en vidéo avec Rayda, à regarder ou à télécharger avec le mot de passe qu’elle vous a donné.', 'جلستكم بالفيديو مع رايدا، للمشاهدة أو للتحميل بكلمة السر التي أعطتكم إياها.'],
  confidentialite: ['Ce qu’Issolatej vous demande, à quoi cela sert, ce que Facebook et Instagram en savent, et comment le refuser.', 'ما يطلبه منكم Issolatej، وفيمَ يُستعمل، وما يصل منه إلى فيسبوك وإنستغرام، وكيف ترفضونه.']
};

/** The description of a public page (`page`: its route, the same in both languages). A piece added to the catalogue without its line
 *  here still gets one, from its name; test/catalog.test.mjs says which one is missing. */
export function pageDescription(lang, page, catalog) {
  const at = lang === 'ar' ? 1 : 0;
  const [kind, slug] = page.split('/');
  if (kind === 'products') {
    const product = catalog.products.find(p => p.slug === slug);
    const name = (lang === 'ar' && productsAr[product?.id]?.name) || product?.name || 'Issolatej';
    return (products[product?.id]?.[at] || name + '.') + ' ' + ORDER[lang];
  }
  if (kind === 'collections') {
    // The family's own sentence, as its page shows it.
    const text = (lang === 'ar' ? collectionsAr[slug]?.description : catalog.collections.find(c => c.slug === slug)?.description) || '';
    return text.length < 100 ? (text + ' ' + ORDER[lang]).trim() : text;
  }
  return (kind === 'parcours' ? paths[slug]?.[at] : pages[page]?.[at]) || pages[''][at];
}
