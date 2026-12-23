/**
 * The search block at the foot of the Mattress, Foam and HomeTex pages (client's guide, SEO-07):
 * a price list, a short buying guide, four questions and a few lines in Bangla.
 *
 * Every price is read from the same data as the product cards above it, so the two never disagree.
 * Wording: plain, one idea per paragraph, the search words people type ("mattress price in Bangladesh",
 * "সোফার ফোমের দাম") used where they read naturally, never repeated for their own sake.
 */
import mattress from "@/data/divisions/mattress";
import { liveFurnitureFoamOffers } from "@/data/divisions/foamFurniture";
import { comforterCatalogue } from "@/components/karmo/product/comforter/comforterDetailData";
import { pillowShopItems } from "@/components/karmo/product/pillow/pillowDetailData";
import { contourFoams } from "@/data/divisions/foamContour";
import { FOAM_PRICING_RULES } from "@/components/karmo/product/foamPricing";

const taka = (label) => Number(String(label).replace(/[^\d]/g, "")) || 0;
const money = (n) => `৳${n.toLocaleString("en-IN")}`;
const BN = "০১২৩৪৫৬৭৮৯";
const bn = (n) => n.toLocaleString("en-IN").replace(/\d/g, (d) => BN[d]);

const DELIVERY = {
  q: "Do you deliver all over Bangladesh?",
  a: "Yes, to every district, through courier and our dealer network. Pay cash on delivery or with bKash, Nagad or Rocket; the delivery charge is shown at checkout.",
};

/* ── Mattress ─────────────────────────────────────────────────────────── */

const beds = mattress.products.items;
const bed = (id) => beds.find((p) => p.id === id) || {};
const mattressOnly = beds.filter((p) => p.id !== "topper");
const cheapest = Math.min(...mattressOnly.map((p) => taka(p.now)));
const dearest = Math.max(...mattressOnly.map((p) => taka(p.now)));
const topper = taka(bed("topper").now);
const ortho = taka(bed("orthopedic").now);
const pocketFrom = Math.min(...beds.filter((p) => /pocket/i.test(p.name)).map((p) => taka(p.now)));

const mattressGuide = {
  id: "mattress-guide",
  table: {
    heading: "Karmo Mattress Price List in Bangladesh (2026)",
    note: "Queen size (69 × 81 inch) prices with today's offer. Single bed (36 × 75), double bed (48 × 75), king size (72 × 80) and custom sizes are priced on each mattress page.",
    columns: ["Mattress", "Thickness", "Build & feel", "Queen size price"],
    rows: beds.map((p) => ({
      name: p.name,
      href: p.href,
      cells: [p.thickness, (p.specs || []).slice(0, 2).join(", ")],
      now: p.now,
      was: p.was,
    })),
  },
  guide: {
    heading: "How to choose the best mattress for you",
    paragraphs: [
      "Start with how you sleep. If you wake up with back pain or sleep on your back, a firm mattress keeps your spine straight: the Karmo Orthopedic Mattress has a firm rebonded core made for posture support. If you share the bed or sleep on your side, a pocket spring mattress lets each spring move on its own, so you feel less of your partner turning at night.",
      "Think about the weather. Bangladesh is warm and humid for most of the year, so air flow matters. A spring mattress breathes better than a solid block of foam. Bonnell spring uses linked open coils and costs less; pocket spring wraps every spring on its own, so the bed moves less when someone turns.",
      "Measure your bed frame before you order. The common sizes are single bed (36 × 75 inch, about 3 × 6¼ ft), double bed (48 × 75 inch, about 4 × 6¼ ft), queen (69 × 81 inch, about 5¾ × 6¾ ft) and king size (72 × 80 inch, about 6 × 6⅔ ft). A king size mattress suits two adults who want room to turn. If your frame is different, choose Custom on the mattress page and the price follows your size.",
      "Then set your budget. Foam mattresses such as the Karmo King and Prestige give everyday comfort at the lowest price, while the 13-inch pocket spring mattresses give hotel-style comfort; the Euro Top Pocket Spring adds a memory foam layer on top. A Karmo Mattress Topper adds a soft layer to a firm bed for a small cost.",
    ],
  },
  faqs: [
    {
      q: "What is the mattress price in Bangladesh?",
      a: `A queen size Karmo mattress costs from ${money(cheapest)} for the Karmo King Mattress up to ${money(dearest)} for a 13-inch pocket spring mattress, and the Karmo Mattress Topper starts at ${money(topper)}. The price changes with size and thickness; every mattress page shows the price for your size.`,
    },
    {
      q: "Which mattress is best for back pain?",
      a: `A firm mattress that keeps your spine straight. The Karmo Orthopedic Mattress (from ${money(ortho)} in queen size) has a firm rebonded core built for posture support. Not sure which one suits you? Call us and our team will help you choose.`,
    },
    {
      q: "Can I order a mattress in my own size?",
      a: "Yes. Pick Custom on the mattress page and enter your size in inches; the price updates at once.",
    },
    DELIVERY,
  ],
  bangla: {
    heading: "ম্যাট্রেসের দাম কত? (২০২৬)",
    paragraphs: [
      `কারমো মেট্রেসের দাম শুরু ${bn(cheapest)} টাকা থেকে (কুইন সাইজের Karmo King ম্যাট্রেস)। অর্থোপেডিক ম্যাট্রেসের দাম ${bn(ortho)} টাকা, পকেট স্প্রিং ম্যাট্রেস ${bn(pocketFrom)} টাকা থেকে, আর ম্যাট্রেস টপারের দাম ${bn(topper)} টাকা।`,
      "খাটের ম্যাট্রেস বা জাজিম কেনার আগে খাটের মাপ নিয়ে নিন: মাপ অনুযায়ী ম্যাট্রেস ও জাজিমের দাম বদলায়। প্রতিটা ম্যাট্রেসের পেজে নিজের মাপ বেছে নিলেই ম্যাট্রেস এর দাম দেখা যাবে। কোমর ব্যথা থাকলে শক্ত অর্থোপেডিক ম্যাট্রেস ভালো। সারা বাংলাদেশে ডেলিভারি হয়, ক্যাশ অন ডেলিভারিতে।",
    ],
  },
};

/* ── Foam ─────────────────────────────────────────────────────────────── */

const grades = liveFurnitureFoamOffers;
const gradeName = (p) => p.name.replace(/ Foam Combo Offer$/, "");
const setFrom = Math.min(...grades.map((p) => taka(p.now)));
const setTo = Math.max(...grades.map((p) => taka(p.now)));

const foamGuide = {
  id: "foam-guide",
  table: {
    heading: "Karmo Sofa Foam Price List in Bangladesh (2026)",
    note: "Price of one sofa foam set, 10 pieces (5 seat + 5 back), with today's offer. Each grade's page also prices a foam sheet in your own size.",
    columns: ["Foam grade", "Type", "Density", "10 pcs set price"],
    rows: grades.map((p) => {
      const [type, density] = (p.line || "").split(" · ");
      return {
        name: `Karmo ${gradeName(p)}`,
        href: p.href,
        cells: [type, /kg/.test(density || "") ? density : p.specs?.[0] || ""],
        now: p.now,
        was: p.was,
      };
    }),
  },
  guide: {
    heading: "How to choose sofa foam in Bangladesh",
    paragraphs: [
      "Density decides how long foam lasts. Density is the weight of one cubic metre of foam: the higher it is, the firmer the foam feels and the longer it keeps its shape. Karmo makes seven sofa foam grades, from Poly at 25 kg/m³ for light use up to 1965 at 50 kg/m³ for heavy daily seating.",
      "Match the grade to the job. For cushions, back rests and low-cost furniture, Poly or 280 semi rubber foam is enough. For sofa seats used every day, choose a rubber grade such as 2001, HD or 4G pure rubber foam, which springs back after years of sitting.",
      "Other uses have their own foam: bed foam, contour sofa foam and car and bus seat foam are on the Bed & Automotive page, and shoe sole and insole foam on the Footwear page.",
      "Karmo has made foam in Bangladesh since 1965. Every set is cut to standard sofa sizes, and furniture makers can order foam cut to their own sizes.",
    ],
  },
  faqs: [
    {
      q: "What is the Karmo foam price?",
      a: `A Karmo sofa foam set of 10 pieces (5 seat + 5 back) costs from ${money(setFrom)} for Poly foam to ${money(setTo)} for Signature foam. Each grade's page also prices a single foam sheet in your own size.`,
    },
    {
      q: "Which foam is best for a sofa?",
      a: "For a sofa you sit on every day, a rubber grade foam of 37 kg/m³ or more: Karmo 2001, HD or 4G. 4G is a pure rubber grade at 45 kg/m³, and 1965 at 50 kg/m³ is the most premium.",
    },
    {
      q: "What is the difference between rubber and semi rubber foam?",
      a: "Semi rubber foam such as Karmo 280 (30 kg/m³) is softer and costs less, good for cushions and light use. Rubber grade foam such as 2001, HD and 4G is denser and firmer, and lasts longer under daily weight.",
    },
    {
      q: "Do you supply foam in bulk to furniture makers?",
      a: "Yes. Karmo supplies foam to furniture makers, footwear makers and industry across Bangladesh. Call us or send a message and our sales team will come back to you.",
    },
  ],
  bangla: {
    heading: "ফোমের দাম কত? (২০২৬)",
    paragraphs: [
      `কারমো ফোমের দাম: ১০ পিসের সোফা ফোম সেট (৫ সিট + ৫ ব্যাক) পাওয়া যায় ${bn(setFrom)} টাকা থেকে ${bn(setTo)} টাকা পর্যন্ত। সোফার ফোমের দাম নির্ভর করে ফোমের ঘনত্বের (density) উপর: ঘনত্ব যত বেশি, ফোম তত বেশি টেকসই।`,
      "প্রতিদিন বসার সোফার জন্য 2001, HD বা 4G ফোম ভালো। খাটের ফোমের দাম আর গাড়ির সিটের ফোমের জন্য Bed & Automotive পেজ দেখুন। নিজের মাপে ফোম শিট কিনতে প্রতিটা ফোমের পেজে মাপ লিখলেই দাম দেখা যাবে।",
    ],
  },
};

/* ── HomeTex ──────────────────────────────────────────────────────────── */

const comforter = comforterCatalogue[0] || {};
const singles = pillowShopItems.filter((p) => /Head Pillow/.test(p.name));
const relaxFrom = Math.min(...singles.filter((p) => /RelaxTime/.test(p.name)).map((p) => taka(p.now)));
const plushFrom = Math.min(...singles.filter((p) => /Plush/.test(p.name)).map((p) => taka(p.now)));
const combos = pillowShopItems.filter((p) => /Combo/.test(p.name));
const comboFrom = Math.min(...combos.map((p) => taka(p.now)));
const cushions = pillowShopItems.filter((p) => /Cushion Offer/.test(p.name));
const firstOf = (list, re) => list.filter((p) => re.test(p.name)).sort((a, b) => taka(a.now) - taka(b.now))[0] || {};

const hometexGuide = {
  id: "hometex-guide",
  table: {
    heading: "Karmo Comforter & Pillow Price List in Bangladesh (2026)",
    note: "Prices with today's offer. Every comforter print and every pillow size has its own page with the full details.",
    columns: ["Product", "Size / pack", "Filling", "Price"],
    rows: [
      { name: "Karmo Microfiber Comforter", href: "/hometex/comforter", cells: ["1 piece, 18 prints", "Microfiber"], now: comforter.now, was: comforter.was },
      ...[firstOf(singles, /Plush/), firstOf(singles, /RelaxTime/), firstOf(combos, /Plush/), firstOf(combos, /RelaxTime/), firstOf(cushions, /Cushion/)]
        .filter((p) => p.name)
        .map((p) => ({ name: p.name, href: p.href, cells: [p.facts?.[0] || "", p.facts?.[2] || ""], now: p.now })),
    ],
  },
  guide: {
    heading: "How to choose a comforter and pillow",
    paragraphs: [
      "One comforter for the whole year. Karmo comforters are light microfiber quilts: thin enough to use under the AC in summer, warm enough for winter nights. They come in 18 prints and are easy to wash at home.",
      "Pick a pillow by how you sleep. Side sleepers need a fuller pillow that fills the gap between ear and shoulder; back sleepers are usually happier with a medium one. Plush is Karmo's premium microfibre pillow, and RelaxTime is the everyday hollow-fibre pillow at a lower price.",
      "Head pillows come in 18 × 24, 18 × 26 and 18 × 28 inch: choose the one that matches your pillow cover. Combo offers save money when you buy pillows in pairs or with a bolster, and RelaxTime cushions come in packs of 2, 4 and 6 for the sofa.",
    ],
  },
  faqs: [
    {
      q: "What is the comforter price in Bangladesh?",
      a: `A Karmo microfiber comforter costs ${money(taka(comforter.now))} with today's offer (regular price ${money(taka(comforter.was))}), in any of 18 prints, delivered all over Bangladesh.`,
    },
    {
      q: "What is the pillow price in Bangladesh?",
      a: `A Karmo RelaxTime head pillow starts at ${money(relaxFrom)} and a Plush microfibre head pillow at ${money(plushFrom)}. Pillow combo offers start from ${money(comboFrom)}.`,
    },
    {
      q: "Can I use a Karmo comforter in summer?",
      a: "Yes. It is light enough to sleep under with the AC on in summer, and warm enough for winter nights.",
    },
    DELIVERY,
  ],
  bangla: {
    heading: "কমফোর্টার ও বালিশের দাম (২০২৬)",
    paragraphs: [
      `কমফোর্টার এর দাম: Karmo মাইক্রোফাইবার কমফোর্টার ${bn(taka(comforter.now))} টাকা, ১৮টা ডিজাইনে, গরমে এসির নিচে আর শীতে দুই সময়েই চলে।`,
      `বালিশের দাম: RelaxTime ফাইবার বালিশ ${bn(relaxFrom)} টাকা থেকে, আর Plush মাইক্রোফাইবার বালিশ ${bn(plushFrom)} টাকা থেকে। দুইটা বালিশ একসাথে নিলে কম্বো অফারে দাম পড়ে ${bn(comboFrom)} টাকা থেকে।`,
    ],
  },
};

/* ── Foam: Furniture (sofa foam) ──────────────────────────────────────── */

const heights = (id) => {
  const r = FOAM_PRICING_RULES[id];
  return r ? `${r.heightMin}–${r.heightMax} inch` : "";
};

const furnitureGuide = {
  id: "sofa-foam-guide",
  table: {
    heading: "Sofa Foam Price in Bangladesh: 10 Pcs Set (2026)",
    note: "One set is 10 pieces: 5 seat + 5 back. Prices with today's offer. On each grade's page you can also price a single foam sheet in your own size.",
    columns: ["Sofa foam grade", "Type & density", "Colour", "Height", "10 pcs set price"],
    rows: grades.map((p) => {
      const [type, density, colour] = (p.line || "").split(" · ");
      return {
        name: `Karmo ${gradeName(p)}`,
        href: p.href,
        cells: [[type, /kg/.test(density || "") ? density : ""].filter(Boolean).join(", "), colour ? colour[0].toUpperCase() + colour.slice(1) : p.specs?.[1] || "", heights(p.id)],
        now: p.now,
        was: p.was,
      };
    }),
  },
  guide: {
    heading: "Buying sofa foam: what to check",
    paragraphs: [
      "A Karmo sofa foam set has 10 pieces, 5 for the seats and 5 for the backs, enough for a five-seat sofa such as a 3 + 1 + 1 set. The pieces come cut to standard sofa sizes, so a furniture maker can fit them straight away.",
      "Choose the grade by how hard the sofa will work. A drawing-room sofa used every day needs a rubber grade (2001, HD, 4G or 1965) that springs back after years of sitting. For cushions, back rests and furniture that is used now and then, Poly or 280 semi rubber foam does the job for less.",
      "Choose the height last. Karmo sofa foam comes from 2 up to 8 inch (4G up to 6 inch). Seats usually take thicker foam than backs; if you are copying an old sofa, measure its old foam and order the same height.",
      "Old foam that stays pressed down, feels hard at the edges or crumbles at the corners has done its time. New foam of the right grade brings the sofa back without buying a new frame.",
    ],
  },
  faqs: [
    {
      q: "What is the sofa foam price in Bangladesh?",
      a: `A Karmo 10 pcs sofa foam set (5 seat + 5 back) costs from ${money(setFrom)} for Poly foam up to ${money(setTo)} for Signature foam, with today's offer. Each grade's own page prices a sheet in your own size too.`,
    },
    {
      q: "How many pieces are in a Karmo sofa foam set?",
      a: "Ten: 5 seat pieces and 5 back pieces, enough for a five-seat sofa set such as 3 + 1 + 1.",
    },
    {
      q: "How thick should sofa foam be?",
      a: "Karmo sofa foam comes from 2 to 8 inch (4G from 2 to 6 inch). Seats usually take thicker foam than backs. If you are replacing old foam, measure it and order the same height.",
    },
    {
      q: "Can I buy sofa foam in my own size?",
      a: "Yes. Open the grade you want, enter your length, width and height in inches, and the price follows your size. Furniture makers who need foam in bulk can call our sales team.",
    },
  ],
  bangla: {
    heading: "সোফার ফোমের দাম ২০২৬",
    paragraphs: [
      `সোফার ফোমের দাম: Karmo-র ১০ পিসের সোফা ফোম সেট (৫ সিট + ৫ ব্যাক) ${bn(setFrom)} টাকা থেকে ${bn(setTo)} টাকা পর্যন্ত। এক সেটে ৩ + ১ + ১ এর মতো পাঁচ সিটের সোফা হয়ে যায়।`,
      "প্রতিদিন বসার সোফার জন্য রাবার গ্রেডের ফোম (2001, HD, 4G বা 1965) ভালো, কুশন আর কম ব্যবহারের ফার্নিচারে Poly বা 280 সেমি রাবার ফোমই যথেষ্ট। ফোম পাওয়া যায় ২ থেকে ৮ ইঞ্চি উঁচু; নিজের মাপে ফোম শিট কিনতে প্রতিটা ফোমের পেজে মাপ লিখলেই দাম দেখা যাবে।",
    ],
  },
};

/* ── Foam: Bed & Automotive ───────────────────────────────────────────── */

const DENSITY_OF = { "Karmo Ash": "25 kg/m³", "Karmo 280": "30 kg/m³", "Karmo 2001": "37 kg/m³", "Karmo 4G": "45 kg/m³", "Karmo 1965": "50 kg/m³" };

const bedAutomotiveGuide = {
  id: "contour-foam-guide",
  table: {
    heading: "Karmo Contour Sofa Foam Designs & Grades",
    note: "Every contour foam is one seat + back piece. Prices are given on call for now: press Order Now on a foam, or call us, and our team will quote. Bed foam, acoustic foam and rebonded foam are coming soon.",
    columns: ["Contour foam", "Density", "Colour", "Price"],
    rows: contourFoams.map((p) => ({
      name: `${p.contour.design} Design, ${p.contour.grade}`,
      href: p.href,
      cells: [DENSITY_OF[p.contour.grade] || "", p.contour.colour],
      now: p.now || "Price on call",
      was: p.was,
    })),
  },
  guide: {
    heading: "What is contour sofa foam?",
    paragraphs: [
      "Contour foam is foam cut into a ready shape for a seat and its back, so the furniture or seat maker does not have to carve it by hand. Every piece comes out the same, which keeps a whole set of sofas or seats even.",
      "Karmo makes contour foam in five designs: Chattogram, Sylhet, Dhaka, the Karmo design and the Catalogue design. Each design is cut in several foam grades, from Ash (25 kg/m³) for light use up to 1965 (50 kg/m³) for the heaviest daily seating.",
      "Pick the grade the same way as sofa foam: a higher density feels firmer and keeps its shape for longer. For seats that carry people every day, such as a drawing-room sofa or a vehicle seat, choose 2001, 4G or 1965.",
      "Bed foam for mattresses and beds, acoustic foam for studios and offices, and rebonded foam are on their way. Until they are on the site, call us for what is available.",
    ],
  },
  faqs: [
    {
      q: "What is contour sofa foam?",
      a: "Foam cut into a ready shape for a seat and its back. Karmo makes it in five designs (Chattogram, Sylhet, Dhaka, Karmo and Catalogue) and up to five foam grades.",
    },
    {
      q: "What is the contour foam price?",
      a: "Contour foam is priced on call for now. Press Order Now on the foam you like, or call or WhatsApp us, and our team will give you the price for your design, grade and quantity.",
    },
    {
      q: "Which contour foam grade should I choose?",
      a: "For seats used every day, a rubber grade: Karmo 2001 (37 kg/m³), 4G (45 kg/m³) or 1965 (50 kg/m³). Karmo 280 (30 kg/m³) and Ash (25 kg/m³) suit lighter use and lower budgets.",
    },
    {
      q: "Do you sell bed foam and acoustic foam?",
      a: "Karmo bed foam, acoustic foam and rebonded foam are coming soon on the site. Call us in the meantime and our sales team will tell you what is available.",
    },
  ],
  bangla: {
    heading: "কনট্যুর সোফা ফোম ও খাটের ফোম",
    paragraphs: [
      "কনট্যুর ফোম মানে সিট আর ব্যাকের মাপে আগে থেকেই কাটা ফোম। Karmo-র কনট্যুর সোফা ফোম পাঁচটা ডিজাইনে পাওয়া যায়: চট্টগ্রাম, সিলেট, ঢাকা, Karmo আর Catalogue ডিজাইন, Ash থেকে 1965 পর্যন্ত বিভিন্ন গ্রেডে।",
      "কনট্যুর ফোম আর খাটের ফোমের দাম কত জানতে ফোন বা WhatsApp করুন, অথবা পছন্দের ফোমে Order Now চাপুন: আমাদের টিম দাম জানিয়ে দেবে। Karmo-র খাটের ফোম (Bed Foam) আর অ্যাকুস্টিক ফোম শিগগিরই সাইটে আসছে।",
    ],
  },
};

/* ── HomeTex: Comforter ───────────────────────────────────────────────── */

const comforterGuide = {
  id: "comforter-guide",
  table: {
    heading: "Karmo Comforter Price in Bangladesh (2026)",
    note: "Every print is one piece of quilted microfiber comforter at the same price, with today's offer.",
    columns: ["Comforter print", "Look", "Price"],
    rows: comforterCatalogue.map((p) => ({
      name: `${p.print} Comforter`,
      href: `/hometex/comforter/${p.slug}`,
      cells: [p.look ? p.look[0].toUpperCase() + p.look.slice(1) : ""],
      now: p.now,
      was: p.was,
    })),
  },
  guide: {
    heading: "Comforter buying guide",
    paragraphs: [
      "Look at the filling first. Every Karmo comforter is filled with 220 GSM (8 oz) microfiber padding: enough loft to keep you warm on a winter night without feeling heavy.",
      "Then the cover. Karmo uses soft 100% polyester microfiber with smudge-free printing, anti-allergic and anti-dust, so it stays fresh on the bed every day.",
      "One comforter can do the whole year. Under the AC in summer it is just warm enough; in winter it is a light, warm quilt. That is why many people call it an AC comforter as well as a winter comforter.",
      "Care is easy: the comforter is washable, and dry wash keeps it fresh for longest. Pick the print that suits your bedroom: there are 18.",
    ],
  },
  faqs: [
    {
      q: "How much is a Karmo comforter?",
      a: `${money(taka(comforter.now))} with today's offer (regular price ${money(taka(comforter.was))}). Every one of the 18 prints is the same price.`,
    },
    {
      q: "Is it an AC comforter or a winter comforter?",
      a: "Both. The 220 GSM microfiber filling is light enough for an AC room in summer and warm enough for winter nights.",
    },
    {
      q: "How do I wash a Karmo comforter?",
      a: "It is washable at home. For the longest life and freshness, dry wash is recommended.",
    },
    DELIVERY,
  ],
  bangla: {
    heading: "কমফোর্টার এর দাম ২০২৬",
    paragraphs: [
      `কমফোর্টার এর দাম: Karmo মাইক্রোফাইবার কমফোর্টার ${bn(taka(comforter.now))} টাকা (আগের দাম ${bn(taka(comforter.was))} টাকা), ১৮টা ডিজাইনের সবগুলোই একই দামে।`,
      "ভেতরে ২২০ GSM মাইক্রোফাইবার, তাই গরমে এসির নিচে এসি কমফোর্টার হিসেবে, আর শীতে শীতের কমফোর্টার হিসেবে, দুই সময়েই চলে। বাসায় ধোয়া যায়; ড্রাই ওয়াশ করলে বেশি দিন নতুনের মতো থাকে।",
    ],
  },
};

/* ── HomeTex: Pillow ──────────────────────────────────────────────────── */

const sidesFrom = Math.min(...pillowShopItems.filter((p) => /Side Pillow/.test(p.name)).map((p) => taka(p.now)));
const cushionFrom = Math.min(...pillowShopItems.filter((p) => /^Cushion/.test(p.name)).map((p) => taka(p.now)));

const pillowGuide = {
  id: "pillow-guide",
  table: {
    heading: "Karmo Pillow Price List in Bangladesh (2026)",
    note: "Prices with today's offer. Combo offers are priced per pack.",
    columns: ["Pillow", "Size / pack", "Filling", "Price"],
    rows: pillowShopItems.map((p) => ({ name: /Combo/.test(p.name) ? `${p.name} (${(p.facts?.[0] || "").toLowerCase()})` : p.name, href: p.href, cells: [p.facts?.[0] || "", p.facts?.[2] || ""], now: p.now })),
  },
  guide: {
    heading: "How to choose a pillow",
    paragraphs: [
      "Sleep on your side? Take a fuller, firmer pillow that fills the space between your ear and shoulder. Sleep on your back? A medium pillow keeps your neck in line. On your front, a soft, flatter pillow is kinder to the neck.",
      "Plush or RelaxTime? Plush is Karmo's premium pillow, filled with soft microfibre. RelaxTime is the everyday hollow-fibre pillow at a lower price.",
      "Get the size right. Head pillows come in 18 × 24, 18 × 26 and 18 × 28 inch: match the pillow to your pillow cover. Side pillows come in 32 × 27 and 38 × 32 inch, and sofa cushions from 14 × 14 to 20 × 20 inch.",
      "Buying for the whole bed? Combo offers put pillows together, with or without a bolster, for less than buying them one by one.",
    ],
  },
  faqs: [
    {
      q: "What is the pillow price in Bangladesh?",
      a: `A Karmo RelaxTime fiber pillow starts at ${money(relaxFrom)}, a Plush microfibre pillow at ${money(plushFrom)}, a side pillow at ${money(sidesFrom)} and a cushion at ${money(cushionFrom)}. Pillow combos start from ${money(comboFrom)}.`,
    },
    {
      q: "What is the difference between Plush and RelaxTime pillows?",
      a: "Plush is the premium pillow with soft microfibre filling. RelaxTime is the everyday pillow with hollow-fibre filling, at a lower price.",
    },
    {
      q: "Which pillow size should I buy?",
      a: "Match it to your pillow cover: 18 × 24 inch is the most common, with 18 × 26 and 18 × 28 inch for larger covers and beds.",
    },
    DELIVERY,
  ],
  bangla: {
    heading: "বালিশের দাম ২০২৬",
    paragraphs: [
      `বালিশের দাম: Karmo RelaxTime ফাইবার বালিশের দাম ${bn(relaxFrom)} টাকা থেকে, আর Plush মাইক্রোফাইবার বালিশ ${bn(plushFrom)} টাকা থেকে। সাইড পিলো ${bn(sidesFrom)} টাকা থেকে, আর কুশন ${bn(cushionFrom)} টাকা থেকে।`,
      `বালিশ পাওয়া যায় ১৮ × ২৪, ১৮ × ২৬ আর ১৮ × ২৮ ইঞ্চিতে। দুইটা বালিশ বা বালিশ আর কোলবালিশ একসাথে নিলে কম্বো অফারে দাম পড়ে ${bn(comboFrom)} টাকা থেকে।`,
    ],
  },
};

export const PAGE_GUIDES = {
  "/mattress": mattressGuide,
  "/foam": foamGuide,
  "/hometex": hometexGuide,
  "/foam/furniture": furnitureGuide,
  "/foam/bed-automotive": bedAutomotiveGuide,
  "/hometex/comforter": comforterGuide,
  "/hometex/pillow": pillowGuide,
};
