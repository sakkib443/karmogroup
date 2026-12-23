/**
 * Foam division — mattress-parity catalogue (`/foam`).
 * Same section architecture as the client-approved Mattress page:
 * about-as-hero → features → recommended → shapeGrid → lounge → zones → catalogue → order.
 * Artwork lives under `public/karmo/images/foam-2/`.
 */

import { liveFurnitureFoamOffers } from "./foamFurniture";

const IMG = "/pages/foam";
const BADGE = "/shared/hero/badge-number-one.webp";
const CERT_ISO = "/shared/certified/01-iso-9001.webp";
const CERT_UKAS = "/shared/certified/02-ukas.webp";

const foam = {
  slug: "foam",

  bedAutomotiveHero: true,

  banner: {
    hidden: true,
    bg: `${IMG}/bands/lounge-sofa-hq.webp`,
    badge: { src: BADGE, width: 420, height: 330 },
    eyebrowEnd: "Foam Brand",
    headline: "The Chemistry of Comfort",
    cta: [
      { label: "Buy online", href: "#foam-offers", primary: true },
      { label: "Find in stores", href: "/contact" },
    ],
    style: "split-sides",
    overlay: "none",
    showControls: false,
    slides: [],
  },

  features: [
    {
      id: "legacy",
      icon: "/shared/trust/cartoon-v3/legacy-60-v2.webp",
      title: "A legacy of 60 years",
      note: "of lasting foam",
    },
    {
      id: "trusted",
      icon: "/shared/trust/cartoon-v3/trusted-v3.webp",
      title: "Trusted By Million",
      note: "homes & makers",
    },
    {
      id: "recognised",
      icon: "/shared/trust/cartoon-v3/superbrand-v3.webp",
      title: "Recognised By",
      note: "Super Brand",
    },
    {
      id: "natural",
      icon: "/shared/trust/cartoon-v3/natural-v2.webp",
      title: "Pure Rubber Grade",
      note: "no fillers",
    },
    {
      id: "delivery",
      icon: "/shared/trust/cartoon-v3/delivery-fast-v1.webp",
      title: "Fast Delivery",
      note: "Across Bangladesh",
    },
    {
      id: "stores",
      icon: "/shared/trust/cartoon-v3/stores-v2.webp",
      title: "5k+ Stores",
      note: "Pan Bangladesh",
    },
  ],

  recommended: {
    heading: "Which Karmo foam is right for you",
    imageOverlay: true,
    columns: [
      {
        id: "firm",
        image: "/pages/foam/furniture/why/running-shoe-foam-sole-at-sunset.webp",
        alt: "Runner's shoe with a layered foam sole pushing off the road at sunset",
        caption: "IF YOU NEED HIGH-IMPACT SUPPORT & ENERGY RETURN",
      },
      {
        id: "density",
        image: "/pages/foam/furniture/why/flexible-running-shoe-beside-foam-roll.webp",
        alt: "Hand bending a running shoe to show its flexible foam sole, beside a roll of white foam",
        caption: "IF YOU WANT DENSITY THAT LASTS FOR YEARS",
      },
      {
        id: "airflow",
        image: "/pages/foam/furniture/why/shoe-foam-density-collar-tongue-insole.webp",
        alt: "Running shoe cut open to show mid density collar foam, low density tongue foam and a high density insole",
        caption: "IF YOU PREFER COOL, OPEN AIRFLOW COMFORT",
      },
    ],
  },

  shapeGrid: {
    background: "/pages/foam/furniture/mosaic/foam-texture-hq.webp",
    highlights: [
      {
        id: "no-filler",
        icon: "shield",
        badge: "red",
        title: "No Filler",
        overview:
          "100% pure rubber-grade foam — maximum density, clean finish and strength that stands through daily use.",
        background: "/pages/foam/furniture/bands/no-filler-footwear.webp",
      },
      {
        id: "long-durability",
        icon: "feather",
        badge: "blue",
        title: "Long Durability",
        overview:
          "Engineered to resist sagging and hold structure — support that stays true for years of seating.",
      },
      {
        id: "more-resilient",
        icon: "certificate",
        badge: "green",
        title: "More Resilient",
        overview:
          "Superior rebound and firm airflow so cushions recover quickly and stay comfortable.",
      },
    ],
    spotlight: {
      image: "/pages/foam/furniture/mosaic/running-shoes-beside-karmo-foam-rolls.webp",
      alt: "Red and grey running shoes on a cream foam block beside rolls of foam",
      overlay: "bg-[#0b1a33]/20",
      headingLead: "DESIGNED TO ENDURE",
      headingAccent: "",
      headingEnd: "",
      subline: "",
      brand: "",
    },
certifications: [
  {
    id: "flex-test",
    image: "/pages/foam/furniture/badges/flex-test-badge.webp", // ফ্রেম ছাড়া ক্লিন ট্রান্সপারেন্ট ব্যাজ
    title: "100,000+ FLEX CYCLES",
    body: "Zero sole breakdown after 100k automated lab flex tests — built for extreme athletic endurance.",
  },
  {
    id: "shock-absorb",
    image: "/pages/foam/furniture/badges/shock-absorb-badge.webp",
    title: "DYNAMIC SHOCK ABSORPTION",
    body: "Dissipates up to 45% of heel-strike ground impact, reducing knee fatigue and joint pressure.",
  },
],
    faqs: [
      {
        id: "grade",
        question: "What does rubber-grade foam mean at Karmo?",
        answer:
          "It means high-density polyurethane built without cheap fillers — firmer air flow, cleaner recovery and density that holds for furniture, footwear and specialty padding.",
      },
      {
        id: "density",
        question: "How do I choose density for sofas and cushions?",
        answer:
          "Seat bases favour higher density for support; backs and throws can run softer. Visit a store to compare 280, Signature and 1965 side by side.",
      },
      {
        id: "rebonded",
        question: "When should I use rebonded foam?",
        answer:
          "Rebonded is steam-bonded foam chips — excellent for firm bases, mattress cores and heavy-use seating where lasting support matters most.",
      },
      {
        id: "care",
        question: "How should I care for foam after delivery?",
        answer:
          "Keep foam dry, avoid direct heat and sharp folds, and cover finished pieces. For cut sheets, store flat and away from prolonged sun.",
      },
    ],
    film: null,
    still:  "/pages/foam/furniture/mosaic/footwear-sole-v4.webp",
    filmAlt: "Blue running shoe with a thick white foam sole on a rocky shore at sunset",
    filmOverlay: true,
  },

  zones: {
    src: "/pages/foam/furniture/bands/footwear-layers-cutaway.webp",
    alt: "Shoe sole taken apart: perforated insole, blue cushioning foam and a grey rubber outsole",
    width: 1536,
    height: 864,
    heading: "Built density by density",
    subheading:
      "Soft wadding, hi-density rebonded cores and polyethylene bases — pressed and tested for furniture that lasts.",
    icons: [
    { id: "foam", label: "Soft Insole" }, 
    { id: "pillow", label: "Rebound Core" },  
    { id: "springs", label: "Tough Base" },
    ],
    cta: { label: "Find your foam", href: "#foam-offers" },
  },

  lounge: {
    layout: "overlay",
    headingLead: "THE COMFORT YOU FEEL EVERY DAY",
    headingAccent: "",
    kicker: "Sink into Karmo Foam seating",
    titleCard: true,
    cta: null,
    image: {
      src: "/pages/foam/furniture/bands/footwear-comfort-lounge2.webp",
      alt: "Man in cushioned running shoes relaxing on a cream sofa in a sunlit living room",
      position: "object-[center_40%]",
      width: 1920,
      height: 1080,
    },
    slides: [
      {
        id: "lounge",
        align: "left",
        headingLead: "THE COMFORT YOU FEEL EVERY DAY",
        headingAccent: "",
        kicker: "",
        // cta: ,
        veil: true,
        image: {
      src: "/pages/foam/furniture/bands/footwear-comfort-lounge2.webp",
      alt: "Man in cushioned running shoes relaxing on a cream sofa in a sunlit living room",
      position: "object-[center_40%]",
          width: 1920,
          height: 1080,
        },
      },
    ],
  },

  about: {
    asHero: true,
    layout: "overlay",
    headingLead: "We create the chemistry",
    headingAccent: "of comfort",
    kicker: "Pure rubber grade. No fillers. Built to last.",
    eyebrow: "About Karmo Foam",
    bodyLead: "Karmo Foam",
    body:
      " delivers high-density resilience for furniture, footwear and specialty padding — pure rubber grade with firm airflow that holds for years. Made in Bangladesh since 1965.",
    cta: [
      { label: "Find your perfect foam", href: "#foam-offers", primary: true },
      { label: "Contact us", href: "/contact" },
    ],
    image: {
      src: `${IMG}/hero/hero-slide-01-no-foam-v10-hq.webp`,
      alt: "Mustard sofa in a modern living room",
      width: 1536,
      height: 1024,
    },
    slides: [
{
  id: "journey",
  titleCard: true, // <--- এই একটি লাইন আপনার সব সমস্যা সমাধান করে দেবে!
  align: "right",
  headingLead: "ALL YOUR FOOTWEAR NEEDS",
  veil: false,
  /* Footwear foams are all closed-cell (client, 5 Dec 2026, brochure page one): black foam, dark and shadowed,
     the brochure's title, subline and three points on the right. */
  spec: {
    eyebrow: "All your footwear needs",
    title: "Closed-cell foam",
    subline: "Reliable cushion, lasting protection",
    features: [
      { icon: "wave", title: "Shock Absorption", body: "Reduces vibration" },
      { icon: "cells", title: "Uniform Structure", body: "Protects sensitive parts" },
      { icon: "resilient", title: "Durable & Resilient", body: "Maintains shape" },
    ],
  },
  /* Phones: the words sit at the top so the shoe has the bottom of the slide to itself. */
  copyClassName: "self-start pt-10 sm:self-auto sm:pt-0",
  titleOverlay:
    "radial-gradient(ellipse 75% 80% at 28% 55%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.25) 60%, rgba(0,0,0,0.7) 100%), linear-gradient(to left, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.2) 40%, rgba(0,0,0,0) 62%), linear-gradient(to top, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 30%)",
  image: {
    src: "/pages/foam/hero/footwear-closed-cell-bg.webp",
    alt: "A Karmo sports shoe over black closed-cell Karmo foam",
    width: 2400,
    height: 1026,
    position: "object-center",
  },
  flyIn: {
    src: "/pages/foam/hero/footwear-shoe-cutout.webp",
    /* Leader line from the collar padding to a close-up of the closed-cell foam (client, 5 Dec 2026). % of the shoe box. */
    lens: { anchor: { x: 45, y: 18 }, elbow: { x: 56 }, cx: 83, cy: -44, size: 20, src: "/pages/home/footwear/foam-microstructure.webp", alt: "Close-up of Karmo closed-cell footwear foam", caption: "Closed-cell foam, up close" },
    w: 691,
    h: 244,
    left: "2.5%",
    bottom: "13%",
    width: "max(min(86%, 20rem), min(48%, calc(100% - 50rem)))", // never runs under the words on the right
  },
},
      // {
      //   id: "craft",
      //   align: "right",
      //   eyebrowStart: "Bangladesh’s",
      //   eyebrowEnd: "Foam Brand",
      //   badge: { src: BADGE, width: 420, height: 330 },
      //   headingLead: "Density crafted",
      //   headingAccent: "to endure",
      //   kicker: "Every grade cut, tested and ready for makers",
      //   cta: [{ label: "Find your perfect foam", href: "#foam-offers", primary: true }],
      //   image: {
      //     src: `${IMG}/hero/craft-karmo-grades-v9-hq.webp`,
      //     alt: "Karmo 280, Signature and 1965 foam on the left of a living room; clear navy wall on the right for headline copy",
      //     width: 2560,
      //     height: 1096,
      //     /* Tall/full viewport + panoramic art makes the stacks read small on
      //        deploy; zoom into the left floor so they match the intended hero. */
      //     position: "object-[30%_78%]",
      //     className: "origin-[30%_78%] scale-[1.36]",
      //   },
      // },
      // {
      //   id: "grades",
      //   align: "left",
      //   eyebrowStart: "Bangladesh’s",
      //   eyebrowEnd: "Foam Brand",
      //   badge: { src: BADGE, width: 420, height: 330 },
      //   headingLead: "Four grades.",
      //   headingAccent: "one craft",
      //   kicker: "Rubber grade. Higher durability. Fine cell structure",
      //   cta: [{ label: "Find your perfect foam", href: "#foam-offers", primary: true }],
      //   image: {
      //     src: "/pages/foam/hero/home-hero-slide-foam-grades-v2-hq.webp",
      //     alt: "Four Karmo foam grades in front of a white sofa living room",
      //     width: 2560,
      //     height: 1096,
      //     position: "object-center",
      //   },
      // },
    ],
  },

  categories: {
    items: [
      {
        id: "furniture",
        name: "Furniture",
        line: "Sofas, cushions, seating",
        image: "/products/foam/catalog/sofa-olive-hq.webp",
        alt: "Olive sofa built on Karmo foam",
      },
      {
        id: "specialty",
        name: "Specialty",
        line: "Grades for makers",
        image: "/products/foam/catalog/blocks-coral-hq.webp",
        alt: "Colored foam blocks for specialty use",
      },
    ],
  },

  promise: {
    hidden: true,
    heading: "Blending tradition with innovation",
    subline: "Lasting Comfort to your Doorstep",
    still: `${IMG}/bands/lounge-sofa-hq.webp`,
    film: null,
    showFilm: false,
    claims: [
      {
        id: "no-filler",
        icon: "droplet",
        badge: "bg-[#E03131]",
        title: "No Filler",
        body: "Zero fillers — maximum density and lasting strength.",
      },
      {
        id: "long-durability",
        icon: "shield",
        badge: "bg-[#1C7ED6]",
        title: "Long Durability",
        body: "Holds shape under daily use without sagging.",
        solid: true,
      },
      {
        id: "more-resilient",
        icon: "arrow-down",
        badge: "bg-[#2F9E44]",
        title: "More Resilient",
        body: "Rebound and airflow for consistent body support.",
      },
    ],
  },

  spotlight: false,

  products: {
    eyebrow: "Best price",
    headingLead: "Hot offer",
    headingAccent: "for you",
    body: "",
    textured: true,
    variant: "foam",
    offersId: "foam-offers",
    /* Combo cards, so they open the product page on its combo offer (client, 21 Dec 2026). */
    items: liveFurnitureFoamOffers.map((item) => ({ ...item, href: `${item.href}?offer=combo` })),
  },
};

export default foam;
