(function () {
  "use strict";
  window.STORE_CONFIG = {
    siteMode: "guidance",
    brand: {
      name: "Issolatej",
      logoPath: "/assets/brand-logo.svg",
      logoReady: false,
      founderName: "Rayda",
      founderNameNeedsConfirmation: false,
      founderPortrait: "/assets/brand/rayda.jpg"
    },
    currency: "TND",
    language: "fr-TN",
    previewStage: false,
    announcement: "Créations personnelles · livraison en Tunisie",
    deliveryMessage: "Livraison en Tunisie : 7 TND · paiement à la livraison ou par Wafa Cash",
    // No phone number here (15 December 2026): visitors write to Rayda from the contact page.
    contact: { email: "", instagram: "https://www.instagram.com/issolaissola/", facebook: "https://www.facebook.com/Issola-Tej-1190361057642552/", youtube: "https://youtube.com/channel/UCflMVy1zHxDJd49sSuIk9ow" },
    // Orders, stock, promo codes, coaching and the admin run on the Base44 app (base44/): the pages call its
    // functions on their own address (backendUrl stays empty), and Rayda signs in with her Base44 account.
    checkoutMode: "base44",
    base44AppId: "6b1b8545d7543f19a4401c64",
    backendUrl: "",
    reviews: [],
    atelierMedia: [
      { src: "/assets/brand/atelier-1.mp4", title: "Les détails d’un bijou" },
      { src: "/assets/brand/atelier-2.mp4", title: "Les objets de l’atelier" },
      { src: "/assets/brand/atelier-3.mp4", title: "Un moment chez Rayda" }
    ]
  };
}());
