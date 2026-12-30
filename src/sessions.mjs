// Rayda's sessions in video (30 December 2026): shown on the Formations page, bought there by Wafa Cash, and watched on
// a page of their own with the password she gives (src/session-pages.mjs). The price, the password and the video are set
// in the admin (Formations): nothing in this file opens them.
// The first one, « جلسة شحن الأهداف », keeps Rayda's own title; the French one is its translation. The words about it are
// what she says herself at the start of the session: what it does, how to listen, and who should not. `card` is its line
// on the homepage. A session listed here is on sale: the site says « Disponible » (Aymen, 30 December 2026).
// `file` is the name the video takes when it is downloaded; `cover` a picture from the video, 720 and 1280 pixels wide.
export const sessions = [
  {
    id: 'objectifs', slug: 'charger-vos-objectifs', minutes: 35, file: 'Rayda - Charger vos objectifs.mp4', cover: '/assets/seances/objectifs',
    fr: {
      title: 'Charger vos objectifs',
      card: '35 minutes avec Rayda pour nettoyer vos blocages, puis charger vos objectifs de 2027.',
      about: 'Une séance guidée pour commencer une nouvelle année, différente et positive. Rayda vous aide à nettoyer une partie des mémoires liées à l’argent et vos propres blocages, puis elle charge avec vous vos objectifs de 2027.',
      points: ['La respiration par le ventre, pour vous détendre.', 'Le nettoyage, par la lumière et le pardon.', 'La charge de vos objectifs, avec tous vos sens.'],
      know: '<b>À ne pas écouter pendant la grossesse.</b> Trois écoutes seulement, seul·e, espacées dans le temps : un mois, par exemple.',
      before: ['Installez-vous confortablement, assis·e ou allongé·e.', 'Respirez par le ventre, sans forcer.', 'Écoutez-la trois fois seulement, seul·e, en laissant du temps entre chaque écoute : un mois, par exemple.', 'Ne l’écoutez pas si vous êtes enceinte.'],
      alt: 'Une jeune femme assise en tailleur, un casque sur les oreilles, au milieu d’un lac le soir ; au-dessus d’elle, le titre de la séance en arabe.'
    },
    ar: {
      title: 'جلسة شحن الأهداف',
      card: '35 دقيقة مع رايدا، لتنظيف البلوكاجات ثم شحن أهدافكم لسنة 2027.',
      about: 'جلسة موجّهة لبداية عام جديد، مختلف وإيجابي. تساعدكم رايدا على تنظيف جزء من ذاكرة المال ومن البلوكاجات الخاصة بكم، ثم تشحن معكم أهدافكم لسنة 2027.',
      points: ['التنفّس البطني، لترتاحوا.', 'التنظيف بطاقة النور وطاقة الغفران.', 'شحن أهدافكم، بكل حواسكم.'],
      know: '<b>المرأة الحامل لا تسمع هذه الجلسة.</b> تُسمع ثلاث مرات فقط، وحدكم، مع مدة بين المرة والأخرى: شهر مثلًا.',
      before: ['اجلسوا جلسة مريحة، أو استلقوا على السرير.', 'تنفّسوا من البطن، دون أن تتعسّفوا على أنفسكم.', 'اسمعوها ثلاث مرات فقط، وحدكم، مع مدة بين المرة والأخرى: شهر مثلًا.', 'المرأة الحامل لا تسمع الجلسة.'],
      alt: 'شابة جالسة وسط بحيرة عند المساء وعلى أذنيها سمّاعات، وفوقها عنوان الجلسة.'
    }
  }
];

// The same sessions as things to buy: the server prices them from the admin and takes the order
// (scripts/build-functions.mjs adds them to its catalogue). They are not in the shop's own catalogue, nor in the basket.
export const sessionProducts = sessions.map(session => ({
  id: 'seance-' + session.id, session: session.id, name: 'Séance en vidéo « ' + session.fr.title + ' »', nameAr: '«' + session.ar.title + '» بالفيديو',
  options: { format: ['Vidéo'] }, price: null
}));
