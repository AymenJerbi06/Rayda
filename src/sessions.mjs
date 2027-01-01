// Rayda's sessions in video (30 December 2026): shown on the Formations page, bought there by Wafa Cash, and watched on
// a page of their own with the password she gives (src/session-pages.mjs). The price, the password and the video are set
// in the admin (Formations): nothing in this file opens them.
// The first one, « جلسة شحن الأهداف », keeps Rayda's own title; the French one is its translation. `about` and `points` are
// her text, word for word (1 January 2027: « ما تكتب حتى شيء بخلاف هذا », write nothing but this), translated on the French
// page; `card`, the line on the homepage, is the last of her points. `before` is on the session's own page only, once it is
// bought: what she says herself at the start of the video. A session listed here is on sale: the site says « Disponible »
// (Aymen, 30 December 2026).
// `file` is the name the video takes when it is downloaded; `cover` a picture from the video, 720 and 1280 pixels wide.
export const sessions = [
  {
    id: 'objectifs', slug: 'charger-vos-objectifs', file: 'Rayda - Charger vos objectifs.mp4', cover: '/assets/seances/objectifs',
    fr: {
      title: 'Charger vos objectifs',
      card: 'Elle charge vos objectifs en énergie, ce qui aide à accélérer leur manifestation, avec la permission de Dieu.',
      about: 'Cette séance a pour but de :',
      points: [
        'Nettoyer la mémoire de l’argent et une part importante de votre karma lié à l’argent',
        'Nettoyer votre énergie et une partie des blocages qui empêchent la manifestation de vos objectifs',
        'Vous aider à élever vos vibrations et à les accorder à l’énergie de vos objectifs',
        'Charger vos objectifs en énergie, ce qui aide à accélérer leur manifestation, avec la permission de Dieu'
      ],
      before: ['Installez-vous confortablement, assis·e ou allongé·e.', 'Respirez par le ventre, sans forcer.', 'Écoutez-la trois fois seulement, seul·e, en laissant du temps entre chaque écoute : un mois, par exemple.', 'Ne l’écoutez pas si vous êtes enceinte.'],
      alt: 'Une jeune femme assise en tailleur, un casque sur les oreilles, au milieu d’un lac le soir ; au-dessus d’elle, le titre de la séance en arabe.'
    },
    ar: {
      title: 'جلسة شحن الأهداف',
      card: 'تشحن أهدافك بالطاقة و هذا يساعد على تسريع تجليها بإذن الله',
      about: 'هذه الجلسة تهدف إلى:',
      points: [
        'تنظيف ذاكرة المال و جزء هام من كارما المال لديك',
        'تنظيف طاقتك و جزء من البلوكات التي تمنع تجلي أهدافك',
        'تساعدك على رفع ذبذباتك و جعلها تتناسب مع طاقة أهدافك',
        'تشحن أهدافك بالطاقة و هذا يساعد على تسريع تجليها بإذن الله'
      ],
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
