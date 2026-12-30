// The privacy page (/confidentialite/, /ar/confidentialite/), since the site carries Meta's Pixel (22 December 2026,
// src/pixel.mjs). Meta asks for a notice on every page with the Pixel, linked to an explanation and a way to say no: the
// line at the foot of the pages (`privacyLine`) leads here, and the switch in the forest card is the way to say no
// (src/privacy.js). Everything said here is what the code does; change both together.
import { META_COOKIES } from './pixel.mjs';
const arrow = '<span aria-hidden="true">↗</span>';
const words = {
  fr: {
    title: 'Confidentialité', eyebrow: 'CONFIDENTIALITÉ',
    h1: 'Vos informations <br /><em>restent les vôtres.</em>',
    lead: 'Ce que le site vous demande, à quoi cela sert, et ce que Facebook et Instagram en savent.',
    askedTitle: 'Ce que vous confiez à Rayda.',
    asked: [
      ['Pour une commande', 'Votre nom, votre téléphone et votre adresse ; votre e-mail pour un livre en PDF.'],
      ['Pour une pièce préparée pour vous', 'Votre date de naissance, et vos objectifs pour le portefeuille. Pour le livre de l’élève, son prénom et sa date de naissance.'],
      ['Pour une séance ou un message', 'Votre prénom, et un téléphone ou un e-mail pour vous répondre.']
    ],
    use: 'Cela sert seulement à préparer, confirmer et livrer ce que vous demandez. Rayda le reçoit par e-mail et dans l’espace privé de la boutique, hébergé par Base44. Vos objectifs ne se lisent que dans cet espace.',
    metaTitle: 'Facebook et Instagram.',
    meta: 'Pour savoir quelles publicités vous amènent ici, ce site utilise le Pixel Meta, qui dépose un cookie sur votre appareil.',
    getsTitle: 'Meta reçoit', gets: 'Les pages ouvertes, les pièces regardées ou ajoutées au panier, le montant et le numéro d’une commande, et ce que tout site voit : votre adresse IP et votre navigateur.',
    neverTitle: 'Le site ne lui envoie jamais', never: 'Votre nom, votre téléphone, votre adresse, votre date de naissance, vos objectifs ni vos messages.',
    choice: 'Mesure des publicités', on: 'Activée sur cet appareil', off: 'Désactivée sur cet appareil', waiting: 'En attente de votre accord',
    more: 'Les cookies de Meta',
    deviceTitle: 'Sur votre appareil', device: 'Votre panier, ce choix et le mot de passe d’une séance en vidéo sont gardés dans votre navigateur ; Base44 y note aussi, pendant 30 jours, le site qui vous a amené. Les visites sont comptées par jour, sans savoir qui vous êtes.',
    rightsTitle: 'Voir, corriger, effacer', rights: 'Vous voulez revoir vos informations, les corriger ou les faire effacer ? Écrivez à Rayda.',
    write: 'Écrire à Rayda', contact: '/contact/', dated: 'Mis à jour le 30 décembre 2026',
    line: 'Publicités mesurées avec le Pixel Meta', link: 'Confidentialité', page: '/confidentialite/'
  },
  ar: {
    title: 'الخصوصية', eyebrow: 'الخصوصية',
    h1: 'معلوماتكم <br /><em>تبقى لكم.</em>',
    lead: 'ما يطلبه منكم الموقع، ولماذا، وما الذي يعرفه فيسبوك وإنستغرام.',
    askedTitle: 'ما تأتمنون رايدا عليه.',
    asked: [
      ['للطلب', 'اسمكم وهاتفكم وعنوانكم، وبريدكم الإلكتروني إن كان الكتاب بصيغة PDF.'],
      ['لقطعة تُحضَّر لكم', 'تاريخ ولادتكم، وأهدافكم إن كانت حافظة المال. ولكتاب التلميذ: اسمه وتاريخ ولادته.'],
      ['لجلسة أو رسالة', 'اسمكم، وهاتف أو بريد إلكتروني للرد عليكم.']
    ],
    use: 'لا يُستعمل ذلك إلا لتحضير ما تطلبونه وتأكيده وتوصيله. يصل إلى رايدا عبر البريد الإلكتروني وفي الفضاء الخاص بالمتجر المستضاف لدى Base44. أما أهدافكم فلا تُقرأ إلا في هذا الفضاء.',
    metaTitle: 'فيسبوك وإنستغرام.',
    meta: 'لنعرف أي إعلانات أوصلتكم إلى هنا، يستعمل هذا الموقع بكسل ميتا (Meta Pixel) الذي يضع ملف تعريف ارتباط (كوكي) على جهازكم.',
    getsTitle: 'يصل إلى ميتا', gets: 'الصفحات التي تفتحونها، والقطع التي تشاهدونها أو تضيفونها إلى السلة، ومبلغ الطلب ورقمه، وما يراه أي موقع: عنوان IP والمتصفح.',
    neverTitle: 'لا يرسل إليها الموقع أبدًا', never: 'اسمكم ولا هاتفكم ولا عنوانكم ولا تاريخ ولادتكم ولا أهدافكم ولا رسائلكم.',
    choice: 'قياس الإعلانات', on: 'مُفعَّل على هذا الجهاز', off: 'متوقّف على هذا الجهاز', waiting: 'في انتظار موافقتكم',
    more: 'ملفات تعريف الارتباط لدى ميتا',
    deviceTitle: 'على جهازكم', device: 'تُحفظ سلتكم وهذا الاختيار وكلمة سر الجلسة بالفيديو في متصفحكم، ويسجّل Base44 فيه أيضًا لمدة 30 يومًا الموقع الذي أوصلكم. ونعدّ الزيارات يوميًا دون أن نعرف من أنتم.',
    rightsTitle: 'الاطلاع والتصحيح والحذف', rights: 'تريدون الاطلاع على معلوماتكم أو تصحيحها أو حذفها؟ راسلوا رايدا.',
    write: 'راسلوا رايدا', contact: '/ar/contact/', dated: 'آخر تحديث: 30 ديسمبر 2026',
    line: 'قياس الإعلانات عبر بكسل ميتا', link: 'الخصوصية', page: '/ar/confidentialite/'
  }
};
export const privacyTitle = lang => words[lang].title;
/** At the foot of every page. */
export const privacyLine = lang => `<span class="g-footer-privacy">${words[lang].line} · <a href="${words[lang].page}">${words[lang].link}</a></span>`;
export function privacyPage(lang) {
  const w = words[lang];
  return `<section class="g-page-heading"><p class="g-eyebrow" data-reveal>${w.eyebrow}</p><h1 data-reveal>${w.h1}</h1><p data-reveal>${w.lead}</p></section><section class="p-privacy"><div class="p-asked" data-reveal><h2>${w.askedTitle}</h2><dl>${w.asked.map(([when, what]) => `<div><dt>${when}</dt><dd>${what}</dd></div>`).join('')}</dl><p>${w.use}</p></div><div class="p-meta" data-reveal><h2>${w.metaTitle}</h2><p>${w.meta}</p><dl><div><dt>${w.getsTitle}</dt><dd>${w.gets}</dd></div><div><dt>${w.neverTitle}</dt><dd>${w.never}</dd></div></dl><button type="button" class="p-switch" role="switch" aria-checked="true" data-privacy-switch data-on="${w.on}" data-off="${w.off}" data-waiting="${w.waiting}" hidden><span class="p-switch-words"><b>${w.choice}</b><small data-privacy-state>${w.on}</small></span><span class="p-switch-track" aria-hidden="true"><i></i></span></button><a class="p-more" href="${META_COOKIES}" target="_blank" rel="noopener noreferrer">${w.more} ${arrow}</a></div><div class="p-short"><div><h3>${w.deviceTitle}</h3><p>${w.device}</p></div><div><h3>${w.rightsTitle}</h3><p>${w.rights}</p><a class="g-button" href="${w.contact}">${w.write} ${arrow}</a></div></div><p class="p-dated">${w.dated}</p></section>`.replace(/e-mail/g, '<span class="p-word">e-mail</span>');
}
