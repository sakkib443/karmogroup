import { STAFF_ROLES, ROLE_LABEL, canOpen } from './access';

/**
 * The client's handbook for the admin panel: one entry per menu item, in the menu's order.
 * Shown at /dashboard/admin/guide and printed as a PDF from the same words (manualHtml).
 * Button names stay in English, exactly as they are on screen.
 */
export type ManualPage = {
    /** The menu item's name, as it is in the sidebar. */
    name: string;
    href: string;
    what: string;
    /** What is on the page. */
    see?: string[];
    /** How to use it, in order. */
    steps?: string[];
    note?: string;
};
export type ManualPart = { title: string; pages: ManualPage[] };

const A = '/dashboard/admin';

export const MANUAL_START: { title: string; items: string[] }[] = [
    {
        title: 'লগইন',
        items: [
            'ওয়েবসাইটের উপরের বারে "Sign in" চেপে ইমেইল আর পাসওয়ার্ড দিন।',
            'লগইন হলে নিজের রোলের ড্যাশবোর্ড খোলে। সুপার অ্যাডমিন আর অ্যাডমিনের ড্যাশবোর্ড আলাদা।',
            'উপরে ডান দিকে নামের উপর চাপলে My profile আর Logout পাবেন।',
            'সুপার অ্যাডমিন আর অ্যাডমিন ওই মেনু থেকেই অন্য রোলের ড্যাশবোর্ড কেমন দেখায় তা দেখতে পারেন।',
        ],
    },
    {
        title: 'পাতার উপরের বার',
        items: [
            'ঘণ্টা চিহ্ন: নতুন অর্ডার, ইনকোয়ারি আর রিটার্নের খবর।',
            'Store: ওয়েবসাইটে ফিরে যাওয়া।',
            'বাম কোণের বোতাম: পাশের মেনু লুকানো বা দেখানো।',
            'নির্দেশনা: অনেক পাতায় এই বোতাম আছে, চাপলে ওই পাতার বিস্তারিত নিয়ম খোলে।',
        ],
    },
];

/** An order's way from the website to the customer. */
export const MANUAL_FLOW: { step: string; text: string }[] = [
    { step: 'Pending', text: 'নতুন অর্ডার এসেছে, কাস্টমারকে ফোন করা বাকি।' },
    { step: 'Confirmed', text: 'কাস্টমার ফোনে নিশ্চিত করেছেন। এখন থেকে এটা বিক্রি হিসেবে গোনা হয়।' },
    { step: 'Factory', text: 'ফ্যাক্টরিতে পণ্য স্ক্যান হচ্ছে।' },
    { step: 'Challan Ready', text: 'সব পণ্য স্ক্যান শেষ, চালান ইস্যু হয়েছে।' },
    { step: 'Courier Entry', text: 'পার্সেল কুরিয়ারে দেওয়ার জন্য তৈরি।' },
    { step: 'Shipped', text: 'কুরিয়ারে দেওয়া হয়েছে, কাস্টমারের কাছে যাচ্ছে।' },
    { step: 'Delivered', text: 'কাস্টমার পণ্য পেয়েছেন।' },
];

export const MANUAL: ManualPart[] = [
    {
        title: 'শুরু',
        pages: [
            {
                name: 'Dashboard', href: A,
                what: 'লগইন করলে প্রথম যে পাতা খোলে। আজ কী হলো আর কোন কাজ জমে আছে, এক নজরে।',
                see: [
                    'উপরের চারটা কার্ড: আজকের অর্ডার, কনফার্মের অপেক্ষায়, কাজ চলছে আর আজ ডেলিভারি হয়েছে।',
                    'Daily orders: ৭ বা ৩০ দিনের চার্ট, অর্ডার বা টাকা ধরে।',
                    'ডান পাশে টাকার হিসাব। Sold মানে কনফার্ম হওয়া অর্ডার, Not confirmed yet মানে এখনো ফোন করা বাকি, Earned মানে ডেলিভারি হয়েছে বা অনলাইনে টাকা এসেছে।',
                    'Order pipeline: কোন ধাপে কতগুলো অর্ডার। সব ধাপ যোগ করলে মোট অর্ডার মেলে।',
                ],
                steps: [
                    'যেকোনো কার্ড বা ধাপে চাপুন। Orders পাতা খুলবে, শুধু ওই অর্ডারগুলো নিয়ে।',
                    'নিচের "Waiting for a call" তালিকায় সবচেয়ে পুরনো পেন্ডিং অর্ডার আগে থাকে। উপর থেকে ফোন করা শুরু করুন।',
                ],
                note: 'এজেন্সি, অনলাইন সেলস আর ফ্যাক্টরির ড্যাশবোর্ড আলাদা, তাঁরা শুধু নিজের কাজ দেখেন।',
            },
            {
                name: 'Analytics', href: `${A}/analytics`,
                what: 'তারিখ আর ফিল্টার বেছে যেকোনো হিসাব দেখা, আর ওই অর্ডারগুলো Excel-এ নামানো।',
                see: [
                    'মোট অর্ডার, কলের অপেক্ষায়, কাজ চলছে আর ডেলিভারি, আগের সময়ের চেয়ে কত বাড়ল বা কমল।',
                    'বিক্রির টাকা: কত পাওয়া গেছে আর কত বাকি।',
                    'প্রোডাক্টের ধরন, মাধ্যম, পেমেন্ট আর স্টাফ ধরে বিক্রি।',
                    'সেরা প্রোডাক্ট, কোন সময়ে বেশি অর্ডার আসে, কেন বাতিল হয়, আর প্রতিদিনের হিসাব।',
                ],
                steps: [
                    'উপরে সময় বাছুন, যেমন Today, Last 7 days, All time বা নিজের তারিখ।',
                    'প্রোডাক্ট, মাধ্যম, পেমেন্ট, জোন, বিভাগ, জেলা বা থানা বাছুন। যতগুলো খুশি একসাথে চলে।',
                    '"Download" চাপলে ওই বাছাইয়ের প্রতিটা অর্ডার Excel ফাইলে নামে।',
                ],
                note: 'পেন্ডিং, বাতিল আর ফেরত আসা অর্ডার বিক্রিতে গোনা হয় না।',
            },
            {
                name: 'Compare', href: `${A}/compare`,
                what: 'কোন জেলা, থানা, জোন, প্রোডাক্ট বা কাস্টমার এগিয়ে, তার তুলনা।',
                see: [
                    'বেশি থেকে কম সাজানো তালিকা: কত অর্ডার, কত ডেলিভারি, কত বাতিল আর কত টাকার।',
                    'সবচেয়ে বেশি আর সবচেয়ে কম অর্ডার কোথায়।',
                ],
                steps: [
                    'তারিখ আর ফিল্টার বাছুন, তারপর কী তুলনা করবেন সেটা বাছুন।',
                    'জেলার পাশে "Thanas" চাপলে ওই জেলার থানাগুলো আসে।',
                    'টিক দিয়ে সর্বোচ্চ ৪টা পাশাপাশি দেখুন।',
                    '"Put next to" থেকে অন্য তারিখ বাছলে কত বাড়ল বা কমল দেখায়।',
                ],
                note: 'জোন কোম্পানির নিজের ভাগ, বিভাগ বা জেলা থেকে আলাদা। Shipping পাতার Zones-এ বানানো হয়।',
            },
        ],
    },
    {
        title: 'Orders',
        pages: [
            {
                name: 'Orders', href: `${A}/orders`,
                what: 'ওয়েবসাইট আর ফোনে নেওয়া সব অর্ডার এখানে। প্রতিদিনের মূল কাজ এই পাতায়।',
                see: [
                    'উপরের ঘরগুলো: কোন ধাপে কত অর্ডার। চাপলে শুধু সেগুলো দেখায়।',
                    'তালিকায় তারিখ, কাস্টমার, পেমেন্ট, টাকা, অবস্থা আর পরের কাজ।',
                    'Filters: বিভাগ, জেলা, থানা, প্রোডাক্ট, কুরিয়ার বা টাকার পরিমাণ দিয়ে খোঁজা।',
                ],
                steps: [
                    'পেন্ডিং অর্ডারের কাস্টমারকে ফোন করুন।',
                    'ঠিক থাকলে "Confirm" চাপুন। না নিলে অবস্থা Cancelled করুন, একটা কারণ দিতে হয়।',
                    'কনফার্মের পর অর্ডার ফ্যাক্টরির তালিকায় চলে যায়।',
                    'অর্ডার নম্বরে চাপলে পুরো অর্ডার খোলে: পণ্য, ঠিকানা, পেমেন্ট, চালান, নোট আর কে কখন কী করেছেন।',
                    'ফোনে অর্ডার এলে "Add order" চেপে নাম, নম্বর, ঠিকানা আর পণ্য দিয়ে বসান।',
                    '"Export" দিয়ে যেকোনো দিনের অর্ডার Excel ফাইলে নামান।',
                ],
                note: 'অর্ডার নম্বরের নিচে "Check" লেখা থাকলে অর্ডারটা ভুয়া হতে পারে। ফোন করে নিশ্চিত হয়ে তারপর কনফার্ম করুন।',
            },
            {
                name: 'Incomplete orders', href: `${A}/incomplete-orders`,
                what: 'যাঁরা চেকআউট বা পেমেন্ট পেজ পর্যন্ত এসে অর্ডার শেষ করেননি, তাঁদের তালিকা। এগুলো অর্ডার হিসেবে ধরা হয় না।',
                see: [
                    'Left at payment: পেমেন্ট পেজ থেকে ফিরে গেছেন।',
                    'Typed details, left: নাম বা ফোন নম্বর লিখে চলে গেছেন।',
                    'কে কতবার এসেছেন, ব্যাগে কী ছিল, কত টাকার।',
                ],
                steps: [
                    'ফোন নম্বরে চেপে কল করুন, তারপর "Call result" চেপে ফল লিখে রাখুন।',
                    'কাস্টমার রাজি হলে "Make it an order" চাপুন। ক্যাশ অন ডেলিভারির অর্ডার হয়ে যায়।',
                    'ডান পাশের তীরে চাপলে কবে কী করেছেন সব দেখা যায়।',
                ],
                note: 'অনলাইন পেমেন্টে টাকা আসা নিশ্চিত হলে তবেই অর্ডার হয়। শুধু পেমেন্ট পেজে গেলে অর্ডার হয় না।',
            },
            {
                name: 'Factory scan', href: `${A}/factory`,
                what: 'ফ্যাক্টরি থেকে পণ্য বের করার পাতা। প্রতিটা পণ্য স্ক্যান হয়, তারপর চালান হয়।',
                steps: [
                    'অর্ডার কনফার্ম হলে চালান নিজে থেকে এখানে আসে। এক অর্ডারে কয়েক বিভাগের পণ্য থাকলে আলাদা চালান হয়।',
                    '"Print piece labels" চেপে লেবেল ছাপুন, প্রতিটা পণ্যে একটা করে লাগান।',
                    'পণ্য বের হওয়ার সময় বারকোড স্ক্যান করুন। স্ক্যানার না থাকলে কোড হাতে লিখুন।',
                    'সব পণ্য স্ক্যান হলে "Issue challan" চাপুন। অফিস কপি আর ফ্যাক্টরি কপি একসাথে ছাপা যায়।',
                    'সব চালান হয়ে গেলে অর্ডার নিজে থেকে Challan Ready হয়।',
                ],
                note: 'একটা পণ্য একবারই স্ক্যান হয়, একটা চালান একবারই ইস্যু হয়। চালান হারালে অ্যাডমিন কারণ লিখে আরেক কপি দেন। ফ্যাক্টরির লোক দাম দেখেন না।',
            },
            {
                name: 'SMS log', href: `${A}/sms`,
                what: 'কাস্টমারকে পাঠানো সব SMS-এর তালিকা: কে, কখন, কোন নম্বরে পাঠিয়েছেন আর গেছে কি না।',
                steps: [
                    'SMS পাঠাতে হয় অর্ডার থেকে: অর্ডার কনফার্ম বা বাতিল হলে সেখানে SMS বোতাম আসে।',
                    'উপরের Sent বা Failed ঘরে চেপে দেখুন। না গেলে পাশে কারণ লেখা থাকে, আর "Send again" চেপে আবার পাঠানো যায়।',
                    'অর্ডার নম্বর, নাম বা ফোন দিয়ে খুঁজুন।',
                    'অর্ডার নম্বরে চাপলে ওই অর্ডার খোলে।',
                ],
                note: 'SMS নিজে থেকে যায় না, বোতাম চেপে পাঠাতে হয়।',
            },
            {
                name: 'Fraud check', href: `${A}/fraud-check`,
                what: 'ভুয়া অর্ডার ধরা, আর যাঁরা আগে পার্সেল নেননি তাঁদের চেনা।',
                see: [
                    'Orders to check: সিস্টেম যেগুলো সন্দেহ করেছে, কারণসহ।',
                    'Customers: যাঁরা পার্সেল নেননি বা বারবার বাতিল করেছেন।',
                    'Blocked: যাঁরা আর অর্ডার দিতে পারবেন না।',
                ],
                steps: [
                    'পুরনো অর্ডার পরীক্ষা বাকি থাকলে "Check them now" চাপুন।',
                    'কারণ পড়ে কাস্টমারকে ফোন করুন।',
                    'ঠিক থাকলে "Genuine", ভুয়া হলে "Fake" চাপুন। Fake দিলে অর্ডার বাতিল হয়।',
                    'চাইলে ওই ফোন নম্বর ব্লক করুন। ভুল হলে "Unblock" চাপুন।',
                    'যেকোনো নম্বর লিখে "Check" চাপলে তাঁর আগের সব অর্ডারের ফল দেখায়।',
                ],
                note: 'সিস্টেম নিজে কোনো অর্ডার বাতিল করে না। সিদ্ধান্ত আপনার।',
            },
        ],
    },
    {
        title: 'Courier',
        pages: [
            {
                name: 'Courier dashboard', href: `${A}/courier/dashboard`,
                what: 'কুরিয়ারের সব কাজ এক নজরে: কোন পার্সেল কোথায়, আজ কী করতে হবে আর কুরিয়ারের কাছে কত টাকা পাওনা।',
                see: [
                    'পাঠানোর জন্য তৈরি, কুরিয়ারের কাছে, ডেলিভারি হওয়া আর ফেরত আসা পার্সেল।',
                    'Needs you today: আটকে থাকা পার্সেল, ফেরত আসা পার্সেল আর কাস্টমারের ফেরতের আবেদন।',
                    'Courier money: কুরিয়ারের কাছে পাওনা আর শেষ পাওয়া টাকা। সুপার অ্যাডমিন আর অ্যাডমিন দেখেন।',
                ],
                steps: [
                    'উপরে All, Pathao বা Steadfast বাছুন। শুধু ওই কুরিয়ারের হিসাব আসে।',
                    'যেকোনো ঘরে চাপলে সেই পার্সেলগুলোর তালিকা খোলে।',
                    '"Send parcels" চাপলে পাঠানোর জন্য তৈরি পার্সেলের তালিকা আসে।',
                ],
            },
            {
                name: 'Courier parcels', href: `${A}/courier`,
                what: 'প্রতিটা অর্ডারের পার্সেল কোথায় আছে: কুরিয়ারে দেওয়া থেকে ডেলিভারি বা ফেরত পর্যন্ত।',
                see: [
                    'Ready to ship: কুরিয়ারে দেওয়ার জন্য তৈরি।',
                    'Sent to courier, In transit: কুরিয়ারের কাছে, রাস্তায়।',
                    'On hold: কুরিয়ার আটকে রেখেছে, কাস্টমারকে ফোন করুন।',
                    'Delivered, Returned, Cancelled: কাজ শেষ।',
                ],
                steps: [
                    'চালান হয়ে গেলে অর্ডারটা Courier Entry ধাপে নিন।',
                    'উপরের Pathao বা Steadfast ট্যাবে শুধু ওই কুরিয়ারের পার্সেল থাকে। যেগুলো এখনো কাউকে দেওয়া হয়নি সেগুলো দুই ট্যাবেই আসে।',
                    '"Send to courier" চেপে Pathao বা Steadfast বাছুন, ঠিকানা আর টাকা মিলিয়ে পাঠান।',
                    'অনেকগুলো একসাথে পাঠাতে টিক দিয়ে পাঠান।',
                    '"Sync all" চাপলে কুরিয়ারের কাছ থেকে সব পার্সেলের নতুন অবস্থা আসে।',
                ],
                note: 'একটা অর্ডার একবারই পাঠানো যায়। পাঠানোর পর ঠিকানা বদলাতে হলে কুরিয়ারের নিজের প্যানেলে বদলাতে হবে।',
            },
            {
                name: 'Courier payouts', href: `${A}/courier-payouts`,
                what: 'কুরিয়ারের সাথে টাকার হিসাব: কত তুলেছে, কত কেটেছে, কত দিয়েছে, কত পাওনা।',
                see: [
                    'Courier owes you: ডেলিভারি হয়েছে কিন্তু কুরিয়ার এখনো টাকা দেয়নি।',
                    'Courier has paid you: কুরিয়ার যত টাকা দিয়েছে।',
                    'Still with the courier: রাস্তায় থাকা পার্সেলের টাকা।',
                ],
                steps: [
                    'উপরে কুরিয়ার আর তারিখ বাছুন।',
                    'Steadfast-এর টাকা এলে "Sync payouts" চাপুন, হিসাব নিজে আসে।',
                    'Pathao-র টাকা এলে তাদের স্টেটমেন্ট দেখে "Add payout" দিয়ে লিখুন।',
                ],
            },
            {
                name: 'Returns', href: `${A}/returns`,
                what: 'পণ্য পাওয়ার পর কাস্টমার ফেরত দিতে চাইলে তাঁর আবেদন এখানে আসে।',
                steps: [
                    'কাস্টমার নিজের অ্যাকাউন্ট থেকে কারণ লিখে আবেদন করেন।',
                    'আবেদন খুলে দেখুন, তারপর "Approve" বা "Reject" চাপুন। Reject করলে কারণ লিখতে হয়।',
                    'টাকা ফেরত দেওয়ার পর "Process Refund" চাপুন, অর্ডার Refunded হয়ে যাবে।',
                ],
                note: '"Process Refund" চাপলে টাকা নিজে থেকে যায় না। আগে বিকাশ, নগদ বা ব্যাংকে পাঠিয়ে তারপর চাপুন। কুরিয়ার থেকে ফেরত আসা পার্সেল এখানে নয়, Courier parcels-এ থাকে।',
            },
        ],
    },
    {
        title: 'Catalog',
        pages: [
            {
                name: 'Products', href: `${A}/products`,
                what: 'প্রোডাক্ট যোগ করা, বদলানো আর মোছার পাতা।',
                steps: [
                    '"Add product" চেপে নাম, ক্যাটাগরি, দাম, ছবি আর বিবরণ দিন।',
                    'রঙ বা সাইজ অনেক হলে প্রতিটার আলাদা দাম আর ছবি দেওয়া যায়।',
                    'তালিকায় নাম লিখে খুঁজুন। সারির শেষের মেনু থেকে Edit বা Delete করুন।',
                    'Draft থাকলে কাস্টমার দেখেন না, Active করলে দেখেন।',
                ],
                note: 'ওয়েবসাইটের এখনকার ম্যাট্রেস, ফোম আর হোমটেক্স এই তালিকায় নেই। ওগুলোর দাম বা ছবি বদলাতে ডেভেলপার টিমকে জানান।',
            },
            {
                name: 'Product approval', href: `${A}/products/moderation`,
                what: 'নতুন প্রোডাক্ট ওয়েবসাইটে যাওয়ার আগে দেখে অনুমতি দেওয়া।',
                steps: [
                    '"Pending" তালিকা থেকে প্রোডাক্ট দেখুন।',
                    'ঠিক থাকলে "Approve", না হলে "Reject" চেপে কারণ লিখুন।',
                ],
            },
            {
                name: 'Reviews', href: `${A}/reviews`,
                what: 'প্রোডাক্ট নিয়ে কাস্টমারের মতামত দেখা আর উত্তর দেওয়া।',
                steps: [
                    'উপরে অবস্থা বেছে নতুন রিভিউ দেখুন।',
                    'টিক চিহ্ন চাপলে অনুমতি, ক্রস চাপলে বাতিল।',
                    'উত্তর দিতে Reply চেপে লিখুন।',
                ],
            },
            {
                name: 'Coupons', href: `${A}/coupons`,
                what: 'ছাড়ের কোড বানানো। কাস্টমার চেকআউটে কোড লিখলে ছাড় পান।',
                steps: [
                    'কোড আর নাম দিন, যেমন EID20।',
                    'ছাড়ের ধরন বাছুন: শতাংশ, নির্দিষ্ট টাকা বা ফ্রি ডেলিভারি।',
                    'কম করে কত টাকার কেনাকাটায় চলবে আর সর্বোচ্চ কত ছাড় হবে লিখুন।',
                    'শুরু আর শেষের তারিখ দিন। মোট কতবার আর একজন কতবার ব্যবহার করতে পারবেন তাও ঠিক করুন।',
                    'Active টিক দিয়ে সেভ করুন। বন্ধ করতে টিক তুলে দিন।',
                ],
                note: '"Full Store" বাছা থাকলে সব প্রোডাক্টেই ছাড় পাওয়া যায়, কোডের নাম যা-ই হোক।',
            },
        ],
    },
    {
        title: 'Customers',
        pages: [
            {
                name: 'Customers', href: `${A}/customers`,
                what: 'যাঁরা অর্ডার করেছেন বা অ্যাকাউন্ট খুলেছেন, সবার তালিকা।',
                see: [
                    'উপরের কার্ড: সব কাস্টমার, যাঁরা অর্ডার করেছেন, যাঁরা বারবার কেনেন, যাঁরা কখনো কেনেননি।',
                    'প্রতিজনের অর্ডার সংখ্যা আর মোট কত টাকার পণ্য নিয়েছেন।',
                ],
                steps: [
                    'নাম বা ফোন নম্বর লিখে খুঁজুন।',
                    'সারির শেষের মেনুতে "Their orders" চাপলে তাঁর সব অর্ডার দেখায়।',
                    '"Add customer" দিয়ে হাতে নতুন কাস্টমার যোগ করা যায়।',
                ],
                note: 'লগইন ছাড়া অর্ডার দিলেও ফোন নম্বর দিয়ে কাস্টমারের অ্যাকাউন্ট নিজে তৈরি হয়।',
            },
            {
                name: 'Inquiries', href: `${A}/inquiries`,
                what: 'ওয়েবসাইটের ফর্ম বা চ্যাট থেকে আসা মেসেজ।',
                steps: [
                    'নতুন মেসেজ "New"-তে আসে।',
                    '"Call" বা WhatsApp চেপে যোগাযোগ করুন।',
                    '"Update" চেপে কী কথা হলো লিখুন, তারপর "Called" বা "Close" করুন।',
                    'অর্ডার দিতে চাইলে "New order" চাপুন, নাম আর ফোন বসানো থাকবে।',
                ],
            },
        ],
    },
    {
        title: 'Career',
        pages: [
            {
                name: 'Job posts', href: `${A}/jobs`,
                what: 'ওয়েবসাইটের ক্যারিয়ার পাতায় চাকরির বিজ্ঞাপন দেওয়া।',
                steps: [
                    'নতুন পোস্টে পদের নাম, বিভাগ, জায়গা, বেতন আর শেষ তারিখ দিন।',
                    'দায়িত্ব, যোগ্যতা আর সুবিধা লিখুন। চাইলে PDF যোগ করুন।',
                    'Published করলে ওয়েবসাইটে দেখায়, Draft রাখলে দেখায় না।',
                    'একই রকম আরেকটা পোস্ট লাগলে Duplicate চাপুন।',
                ],
                note: 'শেষ তারিখ পার হলেও তালিকায় Published লেখা থেকে যায়। লোক নেওয়া শেষ হলে নিজে অবস্থা বদলে দিন।',
            },
            {
                name: 'Applications', href: `${A}/jobs/applications`,
                what: 'ক্যারিয়ার পাতা থেকে আসা সব আবেদন আর CV।',
                steps: [
                    'পদ বা অবস্থা বেছে আবেদন দেখুন।',
                    'আবেদনে চাপলে CV, অভিজ্ঞতা আর চাওয়া বেতন দেখায়।',
                    '"Move to" দিয়ে অবস্থা বদলান, যেমন Shortlisted, Interview বা Hired।',
                    'নিজেদের জন্য নোট আর রেটিং দিয়ে রাখতে পারেন।',
                ],
            },
        ],
    },
    {
        title: 'Reports',
        pages: [
            {
                name: 'Staff activity', href: `${A}/staff-activity`,
                what: 'কোন স্টাফ কী কাজ করলেন, যেকোনো তারিখের।',
                see: [
                    'কে কয়টা অর্ডার নিলেন, কনফার্ম করলেন, বাতিল করলেন।',
                    'কে কয়টা SMS, কুরিয়ার, স্ক্যান আর চালান করলেন।',
                ],
                steps: ['উপরে সময় বাছুন।', 'কারো নামে চাপলে নিচে শুধু তাঁর কাজের তালিকা দেখায়।'],
            },
            {
                name: 'Payments', href: `${A}/payments`,
                what: 'কাস্টমারের কাছ থেকে কবে, কত টাকা, কীভাবে এসেছে।',
                see: [
                    'Received: মোট পাওয়া টাকা, ক্যাশ আর অনলাইন আলাদা করে।',
                    'Still to be paid: চলমান অর্ডারের যে টাকা এখনো আসেনি।',
                    'প্রতিটা পেমেন্টের তালিকা।',
                ],
                steps: [
                    'সময় আর পেমেন্টের ধরন বাছুন।',
                    'নাম, ফোন বা অর্ডার নম্বর দিয়ে নির্দিষ্ট পেমেন্ট খুঁজুন।',
                ],
                note: 'ক্যাশ অন ডেলিভারির টাকা ডেলিভারির দিনে গোনা হয়, অনলাইনের টাকা যেদিন টাকা দেওয়া হয়েছে সেদিনে।',
            },
        ],
    },
    {
        title: 'Site content',
        pages: [
            {
                name: 'All pages', href: `${A}/site-content`,
                what: 'ওয়েবসাইটের লেখা, ছবি আর ভিডিও বদলানোর জায়গা। কোন কোন পাতা বদলানো যায় তার তালিকা।',
                steps: [
                    'যে পাতা বদলাবেন তার "Edit page" চাপুন।',
                    'লেখা বা ছবি বদলান, ওয়েবসাইটে কেমন লাগবে তা পাশেই দেখা যায়।',
                    'যা বদলান তা খসড়া হিসেবে নিজে সেভ হয়, কাস্টমার তখনো দেখেন না।',
                    'সব ঠিক হলে "Publish" চাপুন। তখনই ওয়েবসাইটে বদলায়।',
                    'ভুল হলে "History" থেকে আগের সংস্করণ এনে আবার "Publish" চাপুন।',
                ],
            },
            {
                name: 'Home page', href: `${A}/site-content/home`,
                what: 'ওয়েবসাইটের প্রথম পাতা: বড় স্লাইডার, বিভাগ, ভিডিও আর অন্য অংশ।',
                steps: ['যে অংশ বদলাবেন সেটা খুলুন।', 'লেখা বা ছবি বদলে "Publish" চাপুন।'],
            },
            {
                name: 'Counters', href: `${A}/counters`,
                what: 'হোম পাতার কেমিক্যাল অংশের চারটা সংখ্যা, যেমন কত বছরের অভিজ্ঞতা।',
                steps: ['সংখ্যা, চিহ্ন আর নাম বদলান।', 'সেভ করুন।'],
            },
            {
                name: 'Brand & contact', href: `${A}/site-content/global`,
                what: 'লোগো, ফোন, ইমেইল, ঠিকানা আর সোশ্যাল লিংক। সব পাতায় একসাথে বদলায়।',
                steps: ['ফোন নম্বর বা ঠিকানা বদলান।', '"Publish" চাপুন।'],
            },
            {
                name: 'More settings', href: `${A}/site-content/settings`,
                what: 'যোগাযোগ পাতা, নিচের কোণের কল আর WhatsApp বোতাম, ফুটার, আর প্রাইভেসি ও শর্তের পাতা।',
                steps: ['উপরের ট্যাব থেকে অংশ বাছুন।', 'বদলে সেভ করুন।'],
            },
        ],
    },
    {
        title: 'Settings',
        pages: [
            {
                name: 'Delivery & payment', href: `${A}/delivery-payment`,
                what: 'ডেলিভারি চার্জ আর চেকআউটের পেমেন্ট নম্বর।',
                steps: [
                    '"Inside Dhaka" আর "Outside Dhaka" ঘরে চার্জ লিখে Save চাপুন। নতুন অর্ডারে সাথে সাথে লাগে।',
                    'বিকাশ, নগদ, রকেট বা ব্যাংকের নম্বর বসিয়ে চালু করুন, চেকআউটে দেখাবে।',
                ],
                note: 'ক্যাশ অন ডেলিভারি সবসময় চালু থাকে। পুরনো অর্ডারের চার্জ বদলায় না।',
            },
            {
                name: 'Staff', href: `${A}/staff`,
                what: 'যাঁরা এই প্যানেলে কাজ করেন, তাঁদের অ্যাকাউন্ট আর রোল।',
                steps: [
                    '"Add staff" চেপে নাম, ইমেইল, ফোন, পাসওয়ার্ড আর রোল দিন।',
                    'সারির শেষের মেনু থেকে রোল বদলান, নতুন পাসওয়ার্ড দিন, ব্লক করুন বা মুছুন।',
                    'কেউ কাজ ছাড়লে তাঁর অ্যাকাউন্ট সাথে সাথে ব্লক করুন।',
                ],
                note: 'প্রত্যেককে আলাদা অ্যাকাউন্ট দিন। একটা অ্যাকাউন্ট কয়েকজন চালালে কে কী করেছেন বোঝা যায় না।',
            },
            {
                name: 'My profile', href: `${A}/profile`,
                what: 'নিজের নাম, ফোন, ছবি আর পাসওয়ার্ড বদলানোর জায়গা।',
                steps: [
                    'নাম বা ফোন বদলে সেভ করুন।',
                    'পাসওয়ার্ড বদলাতে আগেরটা দিন, তারপর নতুনটা দুবার লিখুন।',
                ],
            },
            {
                name: 'Documentation', href: `${A}/guide`,
                what: 'এই পাতা। কোন মেনু কীভাবে চলে, সব এখানে লেখা।',
                steps: ['খোঁজার ঘরে মেনু বা কাজের নাম লিখুন।', '"Print / PDF" চেপে ছাপুন বা PDF রাখুন।'],
            },
        ],
    },
];

export const MANUAL_ROLES: { role: string; text: string }[] = [
    { role: 'Super Admin', text: 'মালিক। সব কিছু পারেন, অন্য সুপার অ্যাডমিন আর অ্যাডমিন যোগ করাও।' },
    { role: 'Admin', text: 'দোকান চালান। অর্ডার, টাকা, প্রোডাক্ট, সেটিংস আর নিজের নিচের স্টাফ।' },
    { role: 'Manager', text: 'অর্ডারের সব ধাপ, কাস্টমার, প্রোডাক্ট আর রিপোর্ট। সেটিংস বা রিফান্ড নয়।' },
    { role: 'Online Sales', text: 'কনফার্মের পরের কাজ: চালান, কুরিয়ার, রিটার্ন। ফোনে অর্ডারও নেন।' },
    { role: 'Agency', text: 'শুধু পেন্ডিং অর্ডারে ফোন করে কনফার্ম বা বাতিল, আর SMS।' },
    { role: 'Factory', text: 'পণ্য স্ক্যান আর চালান। দাম দেখেন না।' },
];

/** Waiting for an account or key from the company behind it. Take a line out when it goes live. */
export const MANUAL_PENDING: string[] = [
    'অনলাইন পেমেন্ট (bKash আর SSLCommerz): মার্চেন্ট অ্যাকাউন্ট বসালে চালু হবে। এখন পরীক্ষার অবস্থায় আছে, আসল টাকা আসে না।',
    'কুরিয়ার (Pathao আর Steadfast): তাদের অ্যাকাউন্টের তথ্য বসালে এখান থেকেই পার্সেল পাঠানো যাবে।',
    'SMS: SMS কোম্পানির অ্যাকাউন্ট আর অনুমোদিত নাম লাগবে।',
];

/** "Super Admin, Admin, Manager", straight from the real page rules, so it cannot go stale. */
export const whoOpens = (href: string): string => {
    const roles = STAFF_ROLES.filter((r) => canOpen(r, href));
    return roles.length === STAFF_ROLES.length ? 'সব স্টাফ' : roles.map((r) => ROLE_LABEL[r]).join(', ');
};

const BN = '০১২৩৪৫৬৭৮৯';
export const bn = (v: number) => String(v).replace(/\d/g, (d) => BN[Number(d)]);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const list = (tag: 'ol' | 'ul', items: string[]) => `<${tag}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;

/** The whole handbook as one A4 document, for printing or saving as a PDF. */
export function manualHtml(logo: string): string {
    let no = 0;
    const numbered = MANUAL.map((part) => ({ ...part, pages: part.pages.map((p) => ({ ...p, no: ++no })) }));
    return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>Karmo Admin Dashboard - Client Documentation</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap">
<style>
@page{size:A4;margin:16mm 15mm}
*{box-sizing:border-box}
body{margin:0;color:#222;font:400 10.5pt/1.65 'Hind Siliguri','Nirmala UI',sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3,h4,p{margin:0}
.cover{height:255mm;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;break-after:page}
.cover img{width:72mm;margin-bottom:16mm}
.cover h1{font-size:30pt;line-height:1.25}
.cover p{margin-top:5mm;font-size:13pt;color:#555;max-width:130mm}
.toc{break-after:page}
.toc h2,.sec>h2{font-size:18pt;margin-bottom:4mm;break-after:avoid}
.toc .cols{columns:2;column-gap:12mm}
.toc .grp{break-inside:avoid;margin-bottom:5mm}
.toc h3{font-size:11pt;color:#d44348;margin-bottom:1mm}
.toc p{padding:.6mm 0;border-bottom:1px solid #eee}
.sec{margin-bottom:9mm;break-inside:avoid}
.part{font-size:18pt;margin:0 0 4mm;padding-bottom:2mm;border-bottom:2px solid #d44348;break-after:avoid}
.partwrap{margin-top:10mm}
.item{margin-bottom:8mm;break-inside:avoid}
.item h3{font-size:13.5pt;margin-bottom:1mm}
.item h3 span{color:#d44348;margin-right:2mm}
.item h4{font-size:10pt;margin:2.5mm 0 .5mm}
ol,ul{margin:0;padding-left:6mm}
li{margin:.4mm 0}
.note{margin-top:2.5mm;padding:2mm 3.5mm;background:#fff6e5;border-radius:1.5mm}
.who{margin-top:2mm;font-size:9pt;color:#666}
table{width:100%;border-collapse:collapse}
td{padding:2mm 3mm;border-bottom:1px solid #e5e5e5;vertical-align:top}
td:first-child{width:42mm;font-weight:700}
tr{break-inside:avoid}
</style></head><body>
<div class="cover"><img src="${esc(logo)}" alt="Karmo"><h1>Admin Dashboard<br>Client Documentation</h1><p>অ্যাডমিন প্যানেলের কোন মেনু কী কাজ করে আর কীভাবে চালাতে হয়।</p></div>
<div class="toc"><h2>সূচি</h2><div class="cols">${numbered.map((g) => `<div class="grp"><h3>${esc(g.title)}</h3>${g.pages.map((p) => `<p>${bn(p.no)}. ${esc(p.name)}</p>`).join('')}</div>`).join('')}</div></div>
${MANUAL_START.map((s) => `<div class="sec"><h2>${esc(s.title)}</h2>${list('ul', s.items)}</div>`).join('')}
<div class="sec"><h2>একটা অর্ডার যেভাবে এগোয়</h2><table>${MANUAL_FLOW.map((f, i) => `<tr><td>${bn(i + 1)}. ${esc(f.step)}</td><td>${esc(f.text)}</td></tr>`).join('')}</table></div>
${numbered.map((g) => `<div class="partwrap"><h2 class="part">${esc(g.title)}</h2>${g.pages.map((p) => `<div class="item"><h3><span>${bn(p.no)}</span>${esc(p.name)}</h3><p>${esc(p.what)}</p>${p.see ? `<h4>যা দেখবেন</h4>${list('ul', p.see)}` : ''}${p.steps ? `<h4>যেভাবে কাজ করবেন</h4>${list('ol', p.steps)}` : ''}${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}<p class="who">খুলতে পারেন: ${esc(whoOpens(p.href))}</p></div>`).join('')}</div>`).join('')}
<div class="sec partwrap"><h2>কার কী কাজ</h2><table>${MANUAL_ROLES.map((r) => `<tr><td>${esc(r.role)}</td><td>${esc(r.text)}</td></tr>`).join('')}</table></div>
<div class="sec"><h2>যা এখনো চালু হয়নি</h2>${list('ul', MANUAL_PENDING)}</div>
</body></html>`;
}
