/**
 * Mattress (Matrexx) division — the client's IDEAL page, now expressed as data.
 * Design lives in `components/karmo/division/`; this file is only content.
 *
 * Content gathered from the Mattress Brochure (`karmo-library/02-catalogues/mattress-brochure/`, 28 pages)
 * and the client's own product artwork (`matrexx products/`).
 *
 * `promise.claims[].icon` is a STRING key (resolved to a real icon inside the
 * client component) — data must stay serialisable to cross the server boundary.
 */

const mattress = {
  slug: "mattress",

  banner: {
    /* Split-sides product hero kept in data; the overlay about band sits
       in its place as the page hero. Flip this to restore the old banner. */
    hidden: true,
    bg: "/products/mattress/bands/sleep-well-film-still-hq.webp",
    badge: {
      src: "/shared/hero/badge-number-one.webp",
      width: 420,
      height: 330,
    },
    eyebrowEnd: "Mattress Brand",
    headline: "Always Sound Sleep",
    cta: [
      { label: "Buy online", href: "#mattress-offers", primary: true },
      { label: "Find in stores", href: "/contact" },
    ],
    /* Centre copy; one product per slide, alternating in from right / left. */
    style: "split-sides",
    overlay: "none",
    showControls: false,
    slides: [
      {
        id: "eurotop",
        name: "Euro Top Pocket Spring",
        sub: "Pocketed coils under a plush memory-foam pillow top.",
        image: "/pages/mattress/hero/product-eurotop-pocket-spring.webp",
        alt: "Karmo Euro Top Pocket Spring mattress",
      },
      {
        id: "bonnell",
        name: "Bonnell Spring",
        sub: "Breathable open-coil support, crafted to perfection.",
        image: "/pages/mattress/hero/product-bonnell-spring.webp",
        alt: "Karmo Bonnell Spring mattress",
      },
      {
        id: "pillowtop",
        name: "Pillow Top Pocket Spring",
        sub: "Bedding excellence since 1965 — luxury you can feel.",
        image: "/pages/mattress/hero/product-pillowtop-pocket-spring.webp",
        alt: "Karmo Pillow Top Pocket Spring mattress",
      },
    ],
  },

  /* Homepage StandardStrip — same six cartoon icons, same 5K+ badge. */
  useHomeTrustStrip: true,

  /* Same six pillars + cartoon-v3 icons as the homepage trust strip. */
  features: [
    {
      id: "legacy",
      icon: "/shared/trust/cartoon-v3/legacy-60-v2.webp",
      title: "A legacy of 60 years",
      note: "of healthy sleep",
    },
    {
      id: "trusted",
      icon: "/shared/trust/cartoon-v3/trusted-v3.webp",
      title: "Trusted By Millions",
      note: "families worldwide.",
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
      title: "Natural and",
      note: "Sustainable Products",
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

  /* The side-by-side sleep pictures (imagePair) were taken off the page on 22 Nov 2026;
     the two pictures are kept in karmo-library/05-originals-masters/mattress/unused-but-important/. */

  /* Showroom photo with the brand marks — the image pair follows right under
     it, then the film. The copy, link and per-brand `video` fields are only
     read by the reel layout (MattressBrandReels) — add `layout: "reels"` to
     try that again. */
  brochureBrands: {
    heading: "Our mattress brands",
    eyebrowNote: "Mattress brands",
    titleLine1: "Our mattress",
    titleLine2: "brands",
    kicker: "We test every mattress. Every single one.",
    body: "From Imperial euro-top luxury to everyday Bonnell spring — seven Karmo ranges, each built for a different kind of sleep. Pick a brand to see its sizes and prices.",
    link: { label: "Find your mattress", href: "#mattress-offers" },
    image: "/pages/mattress/brochure/page-03-brands.webp",
    imageAlt: "Karmo mattress in red fabric with white flowers on a low wooden bed in a sunlit bedroom",
    /* Bedroom photo, a soft dark shade on its left quarter, words on top and the
       logos below in two columns (client's ask, 17 Nov). The earlier showroom photo
       with logos baked in: set composed: true, shaded: false and background back to
       "/pages/mattress/bands/mattress-showroom-interior.webp" (aspect "1774 / 887"). */
    shaded: true,
    eyebrow: "Karmo Mattress",
    /* The client's sunlit bedroom with the red floral Karmo mattress (client, 28 Nov 2026), shown whole,
       no zoom or shift. Before: mattress-brands-bedroom-bg.webp at "0% 65%", shifted -2.5%, zoom 0.85,
       aspect "1983 / 793". */
    background: "/pages/mattress/bands/mattress-brands-bedroom-sunlit.webp",
    /* Picture moved left-to-right and a little closer (client, 5 Dec 2026). */
    backgroundPosition: "0% 60%",
    backgroundZoom: 1.15,
    backgroundShiftX: 4,
    backgroundAspect: "1916 / 821",
    items: [
      {
        id: "imperial",
        href: "/mattress/karmo-imperial-euro-top-mattress",
        src: "/pages/mattress/brochure/logos/logo-imperial-v2.webp",
        alt: "Karmo Imperial Euro Top Mattress",
        video: "/shared/videos/shorts/fb-karmo-mattress-offer.mp4",
      },
      {
        id: "king",
        href: "/mattress/karmo-king-mattress",
        src: "/pages/mattress/brochure/logos/logo-king-v2.webp",
        alt: "Karmo King Mattress",
        video: "/shared/videos/shorts/fb-reel-921228060438784.mp4",
      },
      {
        id: "prestige",
        href: "/mattress/karmo-prestige-mattress",
        src: "/pages/mattress/brochure/logos/logo-prestige-v2.webp",
        alt: "Karmo Prestige Mattress",
        video: "/shared/videos/shorts/fb-reel-845505688502810.mp4",
      },
      {
        id: "orthopedic",
        href: "/mattress/karmo-orthopedic-mattress",
        src: "/pages/mattress/brochure/logos/logo-orthopedic-v2.webp",
        alt: "Karmo Orthopedic Mattress",
        video: "/shared/videos/shorts/fb-reel-785013297942063.mp4",
      },
      {
        id: "bonnell",
        href: "/mattress/karmo-bonnell-spring-mattress",
        src: "/pages/mattress/brochure/logos/logo-bonnell-v2.webp",
        alt: "Karmo Bonnell Spring Mattress",
        video: "/shared/videos/shorts/fb-reel-747210751746270.mp4",
      },
      {
        id: "natural",
        href: "/mattress",
        src: "/pages/mattress/brochure/logos/logo-natural-v2.webp",
        alt: "Karmo Natural Mattress",
        video: "/shared/videos/shorts/fb-reel-3242808395880988.mp4",
      },
      {
        id: "euro-top-pocket",
        href: "/mattress/karmo-euro-top-pocket-spring-mattress",
        src: "/pages/mattress/brochure/logos/logo-euro-top-pocket-v1.webp",
        alt: "Karmo Euro Top Pocket Spring Mattress",
        video: "/shared/videos/shorts/fb-reel-1822025445099889.mp4",
      },
      {
        id: "pillow-top-pocket",
        href: "/mattress/karmo-pillow-top-pocket-spring-mattress",
        src: "/pages/mattress/brochure/logos/logo-pillow-top-pocket-v1.webp",
        alt: "Karmo Pillow Top Pocket Spring Mattress",
        video: "/shared/videos/shorts/fb-reel-1822025445099889.mp4",
      },
      {
        id: "folding",
        href: "/mattress/karmo-folding-mattress",
        src: "/pages/mattress/brochure/logos/logo-folding-v1.webp",
        alt: "Karmo Folding Mattress",
        video: "/shared/videos/shorts/fb-reel-1822025445099889.mp4",
        wide: true,
      },
    ],
  },

  /* Feature mosaic — hidden on this mattress page.
     Parked for the mattress details page / single mattress page.
     Set hidden back to false there (or move this block onto that page)
     to show Long Lasting, Anti Allergic, Quality Certified, Designed to
     de-stress, Pocket Springs, Doctor Recommended and the cutaway photo.
     skin: "organized" is the current layout (site type + 2-col layers).
     Set skin back to "mosaic" to restore the previous full-width tile grid. */
  /* Under the brands band (client, 5 Dec 2026): a photo on the left, the mattress film on the right.
     The film opens on the client's Pillow Top offer post (its thumbnail too) for 2 s. */
  photoFilmSplit: {
    image: {
      /* Spine-and-mattress cut-away the client made (5 Dec 2026). Was sleep-comfort-premium-floral-v2.webp,
         then the blue take with the Karmo label; now the client's red-gradient take (8 Dec 2026). */
      src: "/pages/mattress/bands/mattress-spine-red-gradient.webp",
      alt: "A Karmo pocket-spring mattress cut open beside a human spine, with close-ups of the springs and the quilted foam layers",
      position: "center",
      /* The whole square picture shows, nothing cropped away. The wide copy is the same picture with
         its grey and red carried on at the sides (20 Dec 2026), so no seam or blur shows. */
      wide: "/pages/mattress/bands/mattress-spine-red-gradient-wide.webp",
      fit: "contain",
      /* The orange discs along the spine catch fire one after another, from the neck down to the
         hip, then the run starts again (client, 8 Dec 2026). Only the disc's own shape lights up —
         the shape comes from mattress-spine-discs-mask.png, cut from this very picture, so the
         light sits exactly on the orange and nowhere else. x and y are the disc's middle, w and h
         its size, all as a share of the picture. Both the list and the mask were read off the
         picture, so a new picture needs both made again. */
      spineGlowLit: "/pages/mattress/bands/mattress-spine-discs-glow.webp",
      spineGlow: [
        { x: 29.51, y: 2.43, w: 5.58, h: 4.86 },
        { x: 27.27, y: 5.62, w: 4.94, h: 4.39 },
        { x: 24.32, y: 9.33, w: 7.5, h: 6.86 },
        { x: 21.65, y: 13.12, w: 5.5, h: 3.27 },
        { x: 19.98, y: 16.71, w: 6.3, h: 4.23 },
        { x: 18.7, y: 19.94, w: 7.1, h: 3.99 },
        { x: 17.22, y: 23.01, w: 7.18, h: 3.11 },
        { x: 17.11, y: 26.56, w: 8.21, h: 3.35 },
        { x: 17.46, y: 30.3, w: 9.25, h: 3.03 },
        { x: 18.54, y: 34.21, w: 9.65, h: 2.55 },
        { x: 20.33, y: 38.88, w: 9.57, h: 3.91 },
        { x: 23.64, y: 43.98, w: 10.13, h: 4.7 },
        { x: 28.59, y: 50.04, w: 11.4, h: 5.02 },
        { x: 33.05, y: 55.42, w: 9.17, h: 2.87 },
        { x: 43.42, y: 94.22, w: 19.86, h: 9.81 },
      ],
      caption: {
        eyebrow: "Karmo Mattress",
        title: "Support that",
        accent: "follows your spine",
        body: "Firm orthopedic for your back. Pocket spring, so two can sleep undisturbed.",
      },
    },
    video: {
      /* The client's finished mattress film (8 Dec 2026). Square, and shown whole. Was the offer film,
         mattress-brands-film-poster-first.mp4. */
      src: "/pages/mattress/bands/mattress-final-film-web.mp4",
      poster: "/pages/mattress/bands/mattress-final-film-poster.webp",
      alt: "Karmo mattress film",
    },
  },
  shapeGrid: {
    hidden: true,
    skin: "organized",
    background: "waves", /* the client's white fabric tile (29 Dec 2026); a picture path here works as before */
    highlights: [
      {
        id: "long-lasting",
        icon: "shield",
        badge: "red",
        title: "Long Lasting",
        overview:
          "Premium materials and non-sag fill — shape and comfort that hold for years of restful sleep.",
        background:
          "/pages/mattress/brochure/inside/exploded-layers.webp",
      },
      {
        id: "anti-allergic",
        icon: "feather",
        badge: "blue",
        title: "Anti Allergic",
        overview:
          "Anti-allergic fill and breathable cotton for a cleaner, healthier night’s sleep.",
      },
      {
        id: "quality-certified",
        icon: "certificate",
        badge: "green",
        title: "Quality Certified",
        overview:
          "ISO 9001 quality management with UKAS accreditation — every mattress tested, one by one.",
      },
    ],
    spotlight: {
      image: "/pages/mattress/mosaic/designed-to-destress.webp",
      alt: "Peaceful sleep on a Karmo mattress",
      headingLead: "Designed",
      headingAccent: "to",
      headingEnd: "de-stress",
      subline: "Pocket springs and anti-allergic fill for deep, lasting rest.",
      brand: "Karmo Mattress",
    },
    inside: {
      heading: "Inside every",
      accent: "Karmo",
      body: "Built layer by layer, then tested one by one.",
      background:
        "/pages/mattress/brochure/craft/unparalleled-texture.webp",
      layers: [
        { id: "jacquard", name: "Jacquard panel", line: "Quilted on USA machinery so air can pass between body and mattress." },
        { id: "microfibre", name: "8 oz microfibre padding", line: "Hollow conjugated fibre — no direct foam against the skin." },
        { id: "felt", name: "Turkey-imported felt", line: "Heat-pressed at 180–200°C so the mattress keeps its thickness." },
        { id: "rebonded", name: "Rebonded foam", line: "Hi-density chips, steam-bonded for lasting support." },
        { id: "pe", name: "Polyethylene foam", line: "Load-bearing PE foam — made only by Karmo." },
        { id: "springs", name: "Pocket springs", line: "Each coil in its own fabric pocket. No motion transfer." },
      ],
      pair: [
        {
          id: "pocket-springs",
          icon: "coils",
          image: "/pages/mattress/mosaic/icons/icon-pocket-springs.webp",
          badge: "blue",
          title: "Pocket Springs",
          overview:
            "Each coil sits in its own fabric pocket — body-mapped support, no motion transfer.",
        },
        {
          id: "doctor-recommended",
          icon: "pulse",
          image: "/pages/mattress/mosaic/icons/icon-doctor-recommended.webp",
          badge: "green",
          title: "Posture Support",
          overview:
            "Firm orthopedic build for spine alignment, night after night.",
        },
      ],
      photo: {
        src: "/pages/mattress/brochure/inside/pocket-cutaway.webp",
        alt: "Karmo pocket-spring mattress with the pillow top peeled back to show foam wadding and coils",
        caption: "Foam wadding · pillow top · pocket springs",
      },
    },
    faqs: [
      {
        id: "pocket-spring",
        question: "What does pocket spring mean in a Karmo mattress?",
        answer:
          "Each coil sits in its own fabric pocket, so movement is isolated and support stays body-mapped — quieter sleep for couples, firmer lift where you need it.",
      },
      {
        id: "thickness",
        question: "Is an 8-inch Karmo mattress thick enough for adults?",
        answer:
          "Yes. Our adult ranges combine layered foam, felt and spring systems sized for everyday body weight — thickness works with the build, not alone.",
      },
      {
        id: "firmness",
        question: "Which Karmo mattress firmness is best for back support?",
        answer:
          "Orthopedic and pocket-spring models favour medium-firm support for spine alignment. Visit a store to feel Prestige, Imperial and Orthopedic side by side.",
      },
      {
        id: "care",
        question: "How should I care for my Karmo mattress after delivery?",
        answer:
          "Keep it protected with a cover, avoid folding or ironing on the surface, and rotate periodically. Deep-clean gently — never soak the core.",
      },
    ],
  },

  /* Sleep Well film — own full-viewport stage, under Inside every Karmo. */
  mattressFilm: {
    /* Shown right under the products section (client, 22 Nov 2026). */
    afterProducts: true,
    /* "Mattress 5" film — 1080p, no audio (plays muted), web-compressed. */
    src: "/shared/videos/mattress-film-5.mp4",
    still: "/products/mattress/bands/mattress-film-5-still.webp",
    alt: "Karmo mattress Sleep Well film",
    /* Website Tag Line, Mattress page #7. */
    heading: "Everyone Assures Quality, But Not Everyone Can Promise Experiences",
  },

  /* Full-width pocket-spring cutaway: solid left rail + image (brochure facts). */
  zones: {
    src: "/pages/mattress/bands/layers-cutaway-sleep-science.webp",
    alt: "Karmo pillow-top pocket-spring mattress cut open to show its foam layers and springs, a woman asleep on top",
    width: 2032,
    height: 774,
    /* Editorial treatment — navy copy panel bleeding into the cutaway, with
       callouts on the photo and the homepage mattress-edge strip underneath.
       Only the mattress division uses it; foam keeps the plain rail. */
    layout: "editorial",
    /* Mattress-side strip under the band — changeable from the page like every picture. */
    edge: "/pages/home/sizes/mattress-border-profile.webp?v=flush4",
    eyebrow: "Karmo Mattress",
    heading: "Built layer by layer",
    headingLead: "Built layer by",
    headingAccent: "layer",
    subheading:
      "Hydraulic Steam Pressed Rebonded Foam · Hi Density Rebonded · Freshest Foam Chips · Conjugate Felt Sheets, Directly From Turkey",
    icons: [
      { id: "foam", label: "Foam wadding", note: "Soft, breathable cushioning." },
      { id: "pillow", label: "Pillow top", note: "Adds plush comfort and a relaxed feel." },
      { id: "springs", label: "Pocket springs", note: "Individual support for undisturbed sleep." },
    ],
    cta: { label: "Find your mattress", href: "#mattress-offers", variant: "outline" },
    /* x/y are percentages of the photo box. `anchorY` is where the leader line
       meets the mattress; the line is drawn vertically at `x`. */
    callouts: [
      {
        id: "knit",
        title: "Premium knit fabric",
        note: "Breathable, soft and skin-friendly.",
        x: 68,
        y: 20,
        anchorY: 44,
        place: "above",
      },
      {
        id: "foam-layers",
        title: "Durable foam layers",
        note: "Long-lasting shape and support.",
        x: 62,
        y: 86,
        anchorY: 60,
        place: "below",
      },
      {
        id: "support",
        title: "High-density support foam",
        note: "Keeps your spine aligned all night.",
        x: 74,
        y: 86,
        anchorY: 64,
        place: "below",
      },
      {
        id: "springs",
        title: "Pocket springs",
        note: "Minimises motion transfer for undisturbed sleep.",
        x: 88,
        y: 86,
        anchorY: 68,
        place: "below",
      },
    ],
  },

  about: {
    /* Full-bleed photo band used as the mattress hero. First slide is the
       Long Lasting still (beach mattress) — it sits under the header. */
    asHero: true,
    layout: "overlay",
    headingLead: "Moments that make a house",
    headingAccent: "feel like home",
    kicker: "We test every mattress, every single one",
    eyebrow: "About Karmo Mattress",
    bodyLead: "Karmo Mattress",
    body:
      " gives you luxury in sensational comfort, engineered for peaceful, healthy sleep across every season. Built in layers of hi-density rebonded and polyethylene foam, Turkey-imported felt, and — depending on the model — pocket springs or natural coconut coir. Anti-allergic, anti-dust and ergonomically shaped for your spine, every mattress is tested one by one for comfort that lasts.",
    cta: [
      { label: "Find your perfect mattress", href: "#mattress-offers", primary: true },
      { label: "Contact us", href: "/contact" },
    ],
    image: {
      src: "/pages/mattress/hero/about-lifestyle-woman-cat-navy-room-hq.webp",
      alt: "A Karmo mattress styled in a calm bedroom",
      width: 1916,
      height: 821,
    },
    slides: [
      {
        id: "lifestyle",
        align: "center",
        titleCard: true,
        /* Lighter than the shared centre default (0.72/0.32/0.22) so the beach
           still reads through. */
        titleOverlay:
          "linear-gradient(to top, rgba(11,21,40,0.50) 0%, rgba(11,21,40,0.22) 45%, rgba(11,21,40,0.14) 100%)",
        /* Official mattress tagline #13 — one line, original centre position. */
        headingLead: "We Sell Emotions",
        sub: "Orthopedic · Pocket Spring · Bonnell Spring mattresses in Bangladesh",
        image: {
          src: "/pages/mattress/hero/mattress-by-the-serene-shore-v1.webp",
          alt: "White floral Karmo mattress on a sandy beach beside the sea",
          width: 1916,
          height: 821,
          /* Anchor to the bottom: when the frame crops the photo on a short
             or narrow screen, the top is cut, never the bottom. */
          position: "object-bottom",
        },
      },
      {
        /* Second slide (22 Nov 2026, FINAL): Summer Comfort Retreat — shown as it is, light shade, no words.
           Tried before it (in karmo-library/05-originals-masters/mattress): mattress-red-floral-comfort-bedroom,
           mattress-serene-sleep-floral, mattress-serene-summer-bedroom, mattress-calm-bedroom-comfort,
           mattress-sunlit-floral-bedroom-petals. */
        id: "summer-comfort-retreat",
        /* The bed sits on the left of the photo, so the words stand on the bare red wall. */
        align: "right",
        titleCard: true,
        titleOverlay:
          "linear-gradient(to top, rgba(11,21,40,0.32) 0%, rgba(11,21,40,0.18) 50%, rgba(11,21,40,0.14) 100%)",
        /* Approved mattress tagline 10 (docs/copy/taglines.md) — the page's own heading type,
           the same as "Designed for Deeper Sleep" on the slide before it (client, 8 Dec 2026).
           It replaced "UP TO 15% OFF", which replaced the red offer ribbon. */
        headingLead: "We Test Every Mattress, Every Single One",
        sub: "Single to king & custom sizes · Delivery all over Bangladesh",
        /* Two lines on the bare wall: the shared title card keeps a heading on one line from
           640 px up, which runs this one off the edge. */
        headingClassName: "sm:!whitespace-normal max-w-[15ch]",
        /* The client's damask mattress bedroom, with the red 15% OFF / EMI / FREE DELIVERY offer of their
           Karmo Mattress post as a tall panel on the empty right, opening left to right (client, 3 Dec 2026).
           Earlier the same day: the sunlit cane-headboard bedroom (mattress-sunlit-cane-bedroom.webp) with the
           offer as a band across the bed. Before that: the "কারমো'র আরামে সব GONE!" picture,
           /pages/mattress/hero/mattress-peaceful-meditation-v2.webp (1978×875, object-top). */
        /* 5 Dec 2026 (client): the red floral mattress with the blue patchwork quilt; the bed is on the
           right, so the offer strip moves to the left. Was mattress-modern-damask-bedroom.webp (object-bottom). */
        /* 8 Dec 2026 (client): the red ribbon and its round "Special Offer" seal are gone; the
           slide carries its own heading instead, like every other slide. To bring the ribbon back,
           set offerBand: true with offerRibbon: true again. */
        image: {
          /* 5 Dec 2026 (client): rose-pattern Karmo mattress, sheer curtains on the left.
             Was mattress-red-floral-blue-quilt-bedroom.webp (1672×941). */
          /* The client's 4% zoom is cut into the file itself (centre 1740×836 of mattress-rose-floral-red-bedroom.webp):
             a CSS zoom drew this slide bigger than the first one, and Google then took it as the page's main picture. */
          src: "/pages/mattress/hero/mattress-rose-floral-red-bedroom-zoomed.webp", /* was mattress-rose-floral-curtain-bedroom.webp */
          alt: "A rose-pattern Karmo pillow-top mattress on a light oak bed in a red bedroom with sunlit sheer curtains",
          width: 1740,
          height: 836,
          position: "object-center",
          /* picture moved a little right-to-left (client, 5 Dec 2026): 1.7% of the frame's width, as the old translateX(-1.7%) */
          style: { objectPosition: "calc(50% - 1.7vw) 50%" },
        },
      },
      {
        id: "transformation",
        /* Off at the client's ask — only the first slide shows. */
        paused: true,
        align: "center",
        titleCard: true,
        headingLead: "The Karmo Mattress Transformation",
        image: {
          src: "/pages/mattress/hero/karmo-style-mattress-transformation.webp",
          alt: "A tired old bed beside a fresh Karmo mattress in a bright city bedroom",
          width: 1774,
          height: 887,
        },
      },
      {
        id: "float",
        paused: true,
        align: "right",
        titleCard: true,
        headingLead: "Crafted for nights that last",
        image: {
          src: "/shared/hero/cooling-cat-karmo-handle-hq.webp",
          alt: "Karmo mattress in a calm bedroom with a sleeping cat",
          width: 1983,
          height: 793,
          /* Anchor to the bottom: crop from the top, never the bottom. */
          position: "object-bottom",
        },
      },
    ],
  },

  /* Kept for when the category gallery is re-enabled (hidden by default). */
  categories: {
    items: [
      {
        id: "orthopedic",
        name: "Orthopedic",
        line: "Spine, joint & posture support",
        image: "/pages/mattress/divisions/mattress-karmo-magnific-syoggvtub8.webp",
        alt: "Karmo Orthopedic mattress styled in a bedroom",
      },
      {
        id: "imperial",
        name: "Imperial",
        line: "The firmest in the range",
        image: "/pages/mattress/divisions/mattress-karmo-magnific-6a2nm3cijo.webp",
        alt: "Karmo Imperial firm mattress",
      },
      {
        id: "bonnell-spring",
        name: "Bonnell Spring",
        line: "Breathable open-coil comfort",
        image: "/pages/mattress/divisions/mattress-karmo-grey-bedroom.webp",
        alt: "Karmo Bonnell Spring mattress",
      },
      {
        id: "pocket-spring",
        name: "Pocket Spring",
        line: "Independent pocket coils",
        image: "/pages/mattress/divisions/mattress-karmo-magnific-p88h92qehw.webp",
        alt: "Karmo Pocket Spring mattress",
      },
      {
        id: "prestige",
        name: "Prestige",
        line: "Two-in-one dual comfort",
        image: "/shared/divisions/mattress-karmo-floral-bedroom.webp",
        alt: "Karmo Prestige dual-comfort mattress",
      },
      {
        id: "natural",
        name: "Natural",
        line: "100% coconut coir, eco-friendly",
        image: "/pages/mattress/divisions/mattress-karmo-magnific-huuqthnvql.webp",
        alt: "Karmo Natural coir mattress",
      },
      {
        id: "king",
        name: "King",
        line: "Everyday value comfort",
        image: "/shared/divisions/mattress-karmo-pro-foam-room.webp",
        alt: "Karmo King economy mattress",
      },
      {
        id: "folding",
        name: "Folding",
        line: "Tri-fold, go anywhere",
        image: "/shared/divisions/hometex-karmo-bedding-studio.webp",
        alt: "Karmo tri-fold folding mattress",
      },
    ],
  },

  promise: {
    /* Claims already live in the feature mosaic above — hide this video band. */
    hidden: true,
    heading: "Sleep Well, Live Well",
    subline: "Everyone Assures Quality, But Not Everyone Can Promise Experiences",
    still: "/products/mattress/bands/sleep-well-film-still-hq.webp",
    film: "/shared/videos/mattress-sleep-well.mp4",
    showFilm: true,
    claims: [
      {
        id: "long-lasting",
        icon: "shield",
        badge: "bg-[#E03131]",
        title: "Long Lasting",
        body: "Built with premium-quality materials and durable non-sag filling, Karmo mattresses are designed to hold their shape and comfort over the years — real support and lasting performance for years of restful sleep.",
      },
      {
        id: "anti-allergic",
        icon: "feather",
        badge: "bg-[#1C7ED6]",
        title: "Anti Allergic",
        body: "Our mattresses feature anti-allergic filling and breathable cotton fabric to reduce dust and allergens, giving you a cleaner, healthier sleeping environment for you and your family.",
        /* The odd card out — solid white in the middle, like the homepage band. */
        solid: true,
      },
      {
        id: "quality-certified",
        icon: "certificate",
        badge: "bg-[#2F9E44]",
        title: "Quality Certified",
        body: "International quality certification you can check: ISO 9001 quality management, accredited by UKAS and approved by Moody International. Every Karmo mattress is tested one by one before it leaves the plant — not sampled, not assumed.",
      },
    ],
  },

  /* Hidden for now — same three claims already sit in the Promise band above.
     Set back to true to bring the split Sleep Well / Live Well section back. */
  spotlight: false,

  /* Names and addresses are the client's final list (21 Dec 2026): the same name in the menu, on the page,
     in the address and in the search title. `id` stays as it was: prices, carts and orders go by it. */
  products: {
    eyebrow: "Best price",
    headingLead: "Hot offer",
    headingAccent: "for you",
    body: "Every Karmo mattress is tested one by one — pocket spring, euro top, orthopedic and more, sized and priced for Bangladesh homes.",
    textured: true,
    // Same quilting background as the homepage bands.
    textureSrc: "/shared/divisions/karmo-pattern-quilt-tuft.webp",
    /* The client's white wave quilting in its place (29 Dec 2026); the line above is the earlier one. */
    texturePattern: "waves",
    variant: "catalogue",
    offersId: "mattress-offers",
    items: [
      {
        id: "king",
        category: "king",
        name: "Karmo King Mattress",
        shortName: "King",
        href: "/mattress/karmo-king-mattress",
        image: "/pages/mattress/divisions/karmo-king-mattress-sage-green-bedroom.webp", // was karmo-king-size-luxury-mattress.webp (client, 23 Dec 2026)
        imageHover: "/pages/mattress/divisions/karmo-king-mattress-navy-floral-front.webp", // was karmo-king-mattress-hover.webp (client, 25 Nov 2026)
        alt: "Karmo King size luxury bed mattress in Bangladesh",
        hoverAlt: "Karmo King Mattress in navy floral fabric on a cream bed base, seen from the front",
        was: "৳ 11,320",
        now: "৳ 9,622",
        line: "Spacious comfort for deeper, shared rest",
        badge: "Best Seller",
        thickness: "4\"",
        rating: 4.8,
        reviews: 186,
        specs: ["PE + Rebonded", "Medium Firm", "10 yr durability"],
        highlights: ["Medium firm support", "Anti-dust & hypoallergenic"],
        defaultSize: "Queen",
      },
      {
        id: "prestige",
        category: "prestige",
        name: "Karmo Prestige Mattress",
        shortName: "Prestige",
        href: "/mattress/karmo-prestige-mattress",
        image: "/pages/mattress/divisions/karmo-prestige-mattress-cream-red-floral-grey-bedroom.webp", // was karmo-prestige-premium-mattress.webp (client, 30 Dec 2026)
        imageHover: "/pages/mattress/divisions/karmo-prestige-mattress-cream-red-floral-front.webp", // was /products/mattress/prestige-hover-vintage-damask.webp
        alt: "Karmo Prestige Mattress in cream fabric with red flowers on a grey bed, grey pillows",
        hoverAlt: "Karmo Prestige Mattress in cream fabric with red flowers on a cream bed base",
        was: "৳ 12,290",
        now: "৳ 10,447",
        line: "Balanced support with a refined sleep surface",
        badge: "Dual Comfort",
        thickness: "4\"",
        rating: 4.7,
        reviews: 142,
        specs: ["Felt + Rebonded", "Dual feel", "10 yr durability"],
        firmness: "One side firm, one side soft",
        bands: { firmness: { text: "Several softness levels on one scale — this mattress gives you two:" } },
        highlights: ["One side soft, one side firm", "Best back support"],
        defaultSize: "Queen",
      },
      {
        id: "orthopedic",
        category: "orthopedic",
        name: "Karmo Orthopedic Mattress",
        shortName: "Orthopedic",
        href: "/mattress/karmo-orthopedic-mattress",
        image: "/pages/mattress/divisions/karmo-orthopedic-mattress-brown-floral-low-bed.webp", // was karmo-orthopaedic-mattress-bangladesh.webp (client, 30 Dec 2026)
        imageHover: "/products/mattress/karmo-orthopedic-mattress-brown-floral-front.webp",
        alt: "Karmo Orthopedic Mattress in brown and orange floral fabric on a low wooden bed",
        hoverAlt: "Karmo Orthopedic Mattress in brown and orange floral fabric on a cream bed base",
        was: "৳ 14,231",
        now: "৳ 12,096",
        line: "Spine-aware firmness for healthier nights",
        badge: "Posture Care",
        thickness: "4\"",
        rating: 4.9,
        reviews: 210,
        specs: ["Rebonded core", "Firm posture", "20 yr durability"],
        firmness: "Firm",
        highlights: ["Spine-aware firmness", "Firm rebonded core"],
        defaultSize: "Queen",
      },
      {
        id: "imperial-eurotop",
        category: "imperial-eurotop",
        name: "Karmo Imperial Euro Top Mattress",
        shortName: "Imperial Euro Top",
        href: "/mattress/karmo-imperial-euro-top-mattress",
        image: "/pages/mattress/divisions/karmo-imperial-euro-top-mattress-navy-floral-walnut-bed.webp", // was karmo-euro-top-luxury-mattress.webp (client, 30 Dec 2026)
        imageHover: "/pages/mattress/divisions/karmo-imperial-euro-top-mattress-navy-front.webp", // was /products/mattress/imperial-hover-navy-studio.webp
        alt: "Karmo Imperial Euro Top Mattress in navy floral fabric on a walnut bed",
        hoverAlt: "Karmo Imperial Euro Top Mattress in navy floral fabric, the stitched top layer in view",
        was: "৳ 19,406",
        now: "৳ 16,495",
        line: "Our stiffest mattress, for a firm posture",
        badge: "Firm Pick",
        thickness: "5\"",
        rating: 4.6,
        reviews: 98,
        specs: ["Hi-density PE", "Extra firm", "Pressure relief"],
        highlights: ["Stiff, even support", "Equal weight distribution"],
        defaultSize: "Queen",
      },
      {
        id: "bonnell-spring",
        category: "bonnell-spring",
        name: "Karmo Bonnell Spring Mattress",
        shortName: "Bonnell Spring",
        href: "/mattress/karmo-bonnell-spring-mattress",
        image: "/pages/mattress/divisions/karmo-bonnell-spring-mattress.webp", // was karmo-bonnell-spring-mattress.jpeg (client, 25 Nov 2026)
        imageHover: "/products/mattress/bonnell-hover-red-showcase.webp",
        alt: "Karmo Bonnell spring mattress with quilted fabric top",
        hoverAlt: "Karmo Bonnell Spring Mattress in red fabric with white flowers on a cream bed base",
        was: "৳ 19,406",
        now: "৳ 16,495",
        line: "Breathable open-coil comfort, crafted to last",
        badge: "Hotel Fav.",
        thickness: "8\"",
        rating: 4.7,
        reviews: 164,
        specs: ["Open coil", "Breathable", "Hypoallergenic"],
        highlights: ["Strong air circulation", "Corporate & hotel ready"],
        defaultSize: "Queen",
      },
      {
        id: "pillow-top-pocket-spring",
        category: "pillow-top-pocket-spring",
        name: "Karmo Pillow Top Pocket Spring Mattress",
        shortName: "Pillow Top Pocket Spring",
        href: "/mattress/karmo-pillow-top-pocket-spring-mattress",
        image: "/pages/mattress/divisions/karmo-pillow-top-pocket-spring-mattress-teal-leaf.webp", // was karmo-pocket-spring-mattress.webp (client, 30 Dec 2026)
        imageHover: "/products/mattress/pillowtop-hover-leaf-display.webp",
        alt: "Karmo Pillow Top Pocket Spring Mattress in white fabric with teal leaves on a linen bed base",
        hoverAlt: "Karmo Pillow Top Pocket Spring Mattress in teal leaf fabric, seen from the corner",
        was: "৳ 52,396",
        now: "৳ 44,537",
        line: "Independent coils under a cloud-soft pillow top",
        badge: "New Launch",
        thickness: "12\"",
        rating: 4.9,
        reviews: 240,
        specs: ["Pocket springs", "3\" pillow top", "No motion transfer"],
        highlights: ["Independent coil comfort", "Soft plush cushioning"],
        defaultSize: "Queen",
      },
      {
        id: "euro-top-pocket-spring",
        category: "euro-top-pocket-spring",
        name: "Karmo Euro Top Pocket Spring Mattress",
        shortName: "Euro Top Pocket Spring",
        href: "/mattress/karmo-euro-top-pocket-spring-mattress",
        image: "/pages/mattress/divisions/karmo-euro-top-pocket-spring-mattress-damask-dark-bed.webp", // was karmo-euro-top-pocket-spring-mattress.webp (client, 30 Dec 2026)
        imageHover: "/pages/mattress/divisions/karmo-euro-top-pocket-spring-mattress-damask-side.webp", // was karmo-euro-top-pocket-spring-hover.webp (client, 25 Nov 2026)
        /* hoverZoom: 1.25 was for the old hover photo; the new one already fills the frame,
           so the zoom cut off both sides of the mattress (client, 26 Nov 2026). */
        alt: "Karmo Euro Top Pocket Spring Mattress in grey and lime damask on a dark bed",
        hoverAlt: "Karmo Euro Top Pocket Spring Mattress in grey and yellow damask, seen from the corner",
        was: "৳ 48,515",
        now: "৳ 41,238",
        line: "Pocketed coils under a plush euro pillow top",
        badge: "Best Seller",
        thickness: "12\"",
        rating: 4.8,
        reviews: 198,
        specs: ["Euro pillow top", "Pocket springs", "Memory foam"],
        highlights: ["Plush euro top feel", "Spine alignment support"],
        defaultSize: "Queen",
      },
      /* Folding Mattress and Mattress Topper carry their own words and pictures, from the Karmo mattress
         brochure (pages 17-18 and 23-24), shown by MattressBrochureBand (client, 24 Dec 2026).
         The folding mattress has no price yet (was / now empty): its page says "Price on call" until a
         price is typed in Admin → Products → Mattress, or here. */
      {
        id: "folding",
        category: "folding",
        name: "Karmo Folding Mattress",
        shortName: "Folding",
        href: "/mattress/karmo-folding-mattress",
        image: "/pages/mattress/divisions/karmo-folding-mattress-blue-tri-fold-bedroom.webp", // was /pages/mattress/brochure/folding/karmo-folding-mattress-blue-tri-fold.webp (client, 30 Dec 2026)
        alt: "Karmo tri-fold folding mattress in blue, opened out on a bedroom floor with a pillow",
        was: null,
        now: null,
        line: "Tri-fold comfort for a guest bed, a patient's bed or a trip",
        badge: "Tri-Fold",
        thickness: "2\"",
        specs: ["Mid-density PU foam", "Waterproof nylon cover", "Zipper system"],
        highlights: ["Easy to set up and store", "Light and waterproof"],
        /* The pictures under the big one; no cloth to choose and no K-A-R-M-O plates (they show quilted mattresses). */
        gallery: [
          "/pages/mattress/brochure/folding/karmo-folding-mattress-blue-tri-fold.webp",
          "/pages/mattress/brochure/folding/hospital-patient-bed-with-folding-mattress.webp",
          "/pages/mattress/brochure/folding/hospital-ward-beds.webp",
        ],
        galleryAlts: {
          "/pages/mattress/brochure/folding/hospital-patient-bed-with-folding-mattress.webp": "A hospital patient bed with a navy folding mattress on it",
          "/pages/mattress/brochure/folding/hospital-ward-beds.webp": "A hospital ward with rows of patient beds",
        },
        plain: true,
        brochure: {
          eyebrow: "Karmo Folding Mattress",
          lead: "Comfort",
          accent: "on the go",
          quote: "Karmo tri-fold mattress offers you comfort on the go. You can use it as a spare guest bed, a yoga partner, or even take it to your dorm room. The folding mattress is easy to set up and store, and comes with a supportive foam construction to ensure proper back support.",
          banner: { src: "/pages/mattress/brochure/folding/hospital-ward-beds.webp", alt: "A hospital ward with rows of patient beds, where folding mattresses are used" },
          features: ["Ensures firmness", "Cool sensation, breathable", "Hypoallergenic, anti dust and mites"],
          /* The client's new pictures in these sections (30 Dec 2026). Before: karmo-folding-mattress-blue-tri-fold-wide.webp here,
             and the hospital patient bed and the half-unfolded mattress as the pair at the end. */
          image: { src: "/pages/mattress/brochure/folding/karmo-folding-mattress-blue-z-fold-studio.webp", alt: "Karmo folding mattress in blue, its three parts opened in a zig-zag on a grey floor", badge: "Tri-fold" },
          gallery: [
            { src: "/pages/mattress/brochure/folding/karmo-folding-mattress-blue-folded-stack.webp", alt: "Karmo folding mattress in blue, folded into a neat stack of three", caption: "Folds away small" },
            { src: "/pages/mattress/brochure/folding/karmo-folding-mattress-blue-folded-as-a-seat.webp", alt: "Karmo folding mattress in blue, folded into a seat with a grey cushion", caption: "Folds into a seat" },
          ],
          details: [
            { src: "/pages/mattress/brochure/folding/zipper-system.webp", label: "Zipper system", alt: "The zip along the edge of the blue cover" },
            { src: "/pages/mattress/brochure/folding/pu-foam-core.webp", label: "PU foam", alt: "The white PU foam inside the blue cover" },
            { src: "/pages/mattress/brochure/folding/waterproof-cover.webp", label: "Waterproof", alt: "Water standing in drops on the blue cover" },
          ],
          about: "Folding mattresses are handy conveniences, used in hospitals, hotels and even homes. These light, ergonomic, waterproof mattresses are popular in the healthcare industry because of their comfort and varied uses. Hospital beds usually carry such mattresses because of their flexibility in height, foot and body contour adjustments, which gives comfort to the patient. They are usually made from mid-density PU foams on the softer side.",
          sizeTitle: "Mattress size",
          sizes: [
            ["Large", "L 79 × W 68 inch", "2 inch"],
            ["Medium", "L 60 × W 72 inch", "2 inch"],
            ["Small", "L 36 × W 72 inch", "2 inch"],
          ],
          listTitle: "Benefits of Folding Mattress",
          list: ["Extra sturdy", "Easy to set up and store", "Light weight", "Fade resistant", "Colour retaining features"],
          chips: { title: "Uses", items: ["Bedridden patients", "Postoperative patients", "Hotel extra guest bed", "Remote camping"] },
          marks: ["Nylon", "Breathable", "Reduces perspiration", "Waterproof"],
          pair: [
            { src: "/pages/mattress/brochure/folding/karmo-folding-mattress-blue-flat-on-rug-with-pillow.webp", alt: "Karmo folding mattress in blue, laid flat on a rug with a white pillow", caption: "A bed in a minute" },
            { src: "/pages/mattress/brochure/folding/karmo-folding-mattress-blue-z-fold-dark-floor.webp", alt: "Karmo folding mattress in blue, opened in a zig-zag on a dark stone floor", caption: "Opens in three" },
          ],
        },
      },
      {
        id: "topper",
        category: "topper",
        name: "Karmo Mattress Topper",
        shortName: "Topper",
        href: "/mattress/karmo-mattress-topper",
        image: "/pages/mattress/divisions/karmo-mattress-topper-navy-on-red-mattress.webp", // was karmo-memory-microfiber-mattress-topper.webp (client, 30 Dec 2026)
        imageHover: "/products/mattress/topper-hover-elegant-bedroom.webp",
        alt: "Karmo Mattress Topper in navy fabric laid on a red floral mattress",
        hoverAlt: "Two folded Karmo mattress toppers, one navy and one cream with red flowers, on a made bed",
        was: "৳ 5,821",
        now: "৳ 4,948",
        line: "Add a softer layer to any mattress you already own",
        badge: "Add Softness",
        thickness: "2\"",
        rating: 4.5,
        reviews: 76,
        specs: ["Soft foam", "Microfibre fill", "Easy fit"],
        bands: { featureSlides: { heading: "Experience you", accent: "can feel." } },
        highlights: ["Instant comfort upgrade", "Washable cover options"],
        defaultSize: "Queen",
        brochure: {
          eyebrow: "Karmo Mattress Topper / Toshok",
          lead: "A little",
          accent: "extra comfort",
          quote: "Mattress toppers are the ideal solution for your comfort. If your current mattress is still in good condition but you want a little extra comfort, they fit simply and neatly over your existing mattress, so they can make an immediate difference to the overall feel of your mattress.",
          banner: { src: "/pages/mattress/brochure/topper/laying-a-topper-on-a-mattress.webp", alt: "Two hands laying a white quilted topper over a mattress" },
          features: ["Export standard thread count and construction", "Wrinkle resistant", "Unparalleled texture"],
          /* The client's new pictures in these sections (30 Dec 2026). Before: topper-hover-elegant-bedroom.webp here,
             topper-cover-on-bed-folded.webp beside the rolls, and cream-floral-topper-corner-folded.webp /
             topper-cover-cream-floral-v2.webp as the pair at the end. */
          image: { src: "/pages/mattress/brochure/topper/karmo-mattress-topper-navy-corner-lifted.webp", alt: "Corner of a navy Karmo Mattress Topper lifted to show its white soft layer, on a red mattress", badge: "Toshok" },
          gallery: [
            { src: "/pages/mattress/brochure/topper/karmo-mattress-topper-navy-hand-press.webp", alt: "A hand pressing the quilted navy Karmo Mattress Topper on a red mattress", caption: "Soft to the touch" },
            { src: "/pages/mattress/brochure/topper/karmo-mattress-topper-cream-floral-on-red-mattress.webp", alt: "Karmo Mattress Topper in cream with pink and red flowers on a red mattress, white pillows", caption: "Fits over your mattress" },
            { src: "/pages/mattress/brochure/topper/rolled-toppers-navy-and-cream.webp", alt: "Two rolled Karmo mattress toppers, one navy print and one cream with pink flowers", caption: "Rolls up to store", fit: "contain" },
            { src: "/products/mattress/topper-hover-elegant-bedroom.webp", alt: "Two folded Karmo mattress toppers, one navy and one cream with red flowers, on a made bed", caption: "Navy or cream floral" },
          ],
          about: "Karmo Toshok / Mattress Topper is made with high quality recycled cotton and soft foam. Our mattress topper comes with a few layers of quilted and independent foams. The mattress pockets are filled with microfibre fillings.",
          sizeTitle: "Topper size",
          sizes: [
            ["Large", "L 79 × W 68 inch", "2 inch"],
            ["Medium", "L 60 × W 72 inch", "2 inch"],
            ["Small", "L 36 × W 72 inch", "2 inch"],
          ],
          listTitle: "Specifications",
          list: ["Natural softness", "Fragrance-free", "Tricot fabric", "Dust and germ free", "100% high quality cotton fabrics", "Washable", "High-density foam"],
          marks: ["Long lasting", "Anti allergic", "Soft & natural", "Quality certified"],
          pair: [
            { src: "/pages/mattress/brochure/topper/karmo-mattress-topper-navy-under-white-sheet.webp", alt: "Karmo Mattress Topper in navy on a made bed, a white sheet over most of it", caption: "Under your sheet" },
            { src: "/pages/mattress/brochure/topper/karmo-mattress-topper-navy-floral-on-bed-base.webp", alt: "Karmo Mattress Topper in navy with pink and blue flowers on a grey bed base", caption: "Quilted cotton cover" },
          ],
        },
      },
    ],
  },

  /* Shown, never submitted. Demo notes only — no form on the page. */
  reviews: {
    eyebrow: "Guest notes",
    headingLead: "Rated by",
    headingAccent: "families",
    note: "A few notes from homes already sleeping on Karmo.",
    items: [
      {
        id: "nusrat",
        name: "Nusrat Jahan",
        city: "Dhaka",
        image: "/pages/mattress/reviews/nusrat.webp",
        rating: 5,
        quote: "The King holds both of us without a dip in the middle. Cool enough for a Dhaka summer, and the quilted top still looks new.",
      },
      {
        id: "imran",
        name: "Imran Hossain",
        city: "Chattogram",
        image: "/pages/mattress/reviews/imran.webp",
        rating: 5,
        quote: "My back used to complain by morning. Two weeks on the Orthopedic and I wake up straight. Firm, not hard.",
      },
      {
        id: "farzana",
        name: "Farzana Akter",
        city: "Sylhet",
        image: "/pages/mattress/reviews/farzana.webp",
        rating: 4,
        quote: "Soft where it should be, supportive underneath. Delivery was on time and the cover feels properly made.",
      },
      {
        id: "rafiq",
        name: "Rafiqul Islam",
        city: "Rajshahi",
        image: "/pages/mattress/reviews/rafiq.webp",
        rating: 5,
        quote: "The euro top is the part we notice every night. Plush at the shoulder, still steady through the hips.",
      },
      {
        id: "mehjabin",
        name: "Mehjabin Chowdhury",
        city: "Khulna",
        image: "/pages/mattress/reviews/mehjabin.webp",
        rating: 4,
        quote: "We turn a lot. The pocket springs keep one side still when the other moves. Quiet, which we did not expect.",
      },
      {
        id: "tanvir",
        name: "Tanvir Ahmed",
        city: "Gazipur",
        image: "/pages/mattress/reviews/tanvir.webp",
        rating: 5,
        quote: "Simple, honest comfort for the price. The edge stays firm when I sit to tie my shoes. No sag after three months.",
      },
    ],
  },
};

export default mattress;
