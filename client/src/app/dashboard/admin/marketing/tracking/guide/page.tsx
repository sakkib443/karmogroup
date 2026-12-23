"use client";

/**
 * Ad tracking setup guide (super admin), in Bangla: what is set up and what is left, how
 * it works, where each ID and key comes from, what is sent when, how to test, and what to
 * do when something goes wrong. Every rule written here is what the code does
 * (backend/src/app/modules/tracking, client/src/lib/marketing.ts): change both together.
 */
import React from 'react';
import Link from 'next/link';
import {
    LuMonitor, LuServer, LuArrowRight, LuCircleCheck, LuCircle, LuShieldCheck, LuFlaskConical,
    LuWrench, LuActivity, LuRadar, LuChartLine, LuCircleAlert,
} from 'react-icons/lu';
import { PageHeader, Btn, Card, cx } from '@/components/admin/ui';
import { useTrackingStatus } from '@/components/admin/marketing/TrackingStatus';

const PIXELS = '/dashboard/admin/marketing/pixels';
const ANALYTICS = '/dashboard/admin/marketing/analytics';
const REPORT = '/dashboard/admin/marketing/tracking';

const Steps = ({ items }: { items: React.ReactNode[] }) => (
    <ol className="space-y-2.5">
        {items.map((x, i) => (
            <li key={i} className="flex gap-3 text-sm leading-relaxed text-gray-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-900 text-xs font-semibold text-white">{i + 1}</span>
                <span className="pt-0.5">{x}</span>
            </li>
        ))}
    </ol>
);
const Bullets = ({ items }: { items: React.ReactNode[] }) => (
    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-gray-700 marker:text-gray-300">
        {items.map((x, i) => <li key={i}>{x}</li>)}
    </ul>
);
const Path = ({ children }: { children: React.ReactNode }) => (
    <span className="rounded-md bg-gray-100 px-1.5 py-0.5 font-medium text-gray-800">{children}</span>
);
const Note = ({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: React.ReactNode }) => (
    <div className={cx('mt-4 rounded-xl border px-4 py-3 text-sm leading-relaxed', tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-blue-100 bg-blue-50 text-blue-800')}>
        {children}
    </div>
);
const SectionTitle = ({ no, title, sub }: { no: string; title: string; sub?: string }) => (
    <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 text-sm font-semibold text-[var(--color-primary)]">{no}</span>
        <div>
            <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
            {sub && <p className="mt-0.5 text-sm text-gray-500">{sub}</p>}
        </div>
    </div>
);

/* ─── What is left, from the saved settings ─── */

function Checklist() {
    const { rows, loading, error } = useTrackingStatus();
    if (error) return null;
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    const items = [
        { done: by.meta?.browser === 'on', text: 'Facebook Pixel ID বসানো', href: PIXELS },
        { done: by.meta?.server === 'on', text: 'Facebook Conversions API টোকেন বসিয়ে সুইচ চালু', href: PIXELS },
        { done: by.ga4?.browser === 'on', text: 'Google Analytics Measurement ID বসানো', href: ANALYTICS },
        { done: by.ga4?.server === 'on', text: 'Google Analytics API secret বসিয়ে সুইচ চালু', href: ANALYTICS },
        { done: by.tiktok?.browser === 'on' && by.tiktok?.server === 'on', text: 'TikTok Pixel ID ও টোকেন (TikTok-এ অ্যাড চালালে)', href: PIXELS, optional: true },
    ];
    const required = items.filter((i) => !i.optional);
    const done = required.filter((i) => i.done).length;
    return (
        <Card
            title="চালু করতে যা বাকি"
            description={loading ? 'দেখা হচ্ছে…' : `দরকারি ${required.length}টার মধ্যে ${done}টা হয়েছে।`}
        >
            <div className="mb-4 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / required.length) * 100}%` }} />
            </div>
            <ul className="divide-y divide-gray-100">
                {items.map((i) => (
                    <li key={i.text}>
                        <Link href={i.href} className="flex items-center gap-3 py-2.5 text-sm hover:text-gray-900">
                            {i.done ? <LuCircleCheck className="shrink-0 text-emerald-600" size={18} /> : <LuCircle className="shrink-0 text-gray-300" size={18} />}
                            <span className={i.done ? 'text-gray-500 line-through decoration-gray-300' : 'text-gray-800'}>{i.text}</span>
                            {i.optional && <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500">ঐচ্ছিক</span>}
                            {!i.done && <LuArrowRight className="ml-auto text-gray-400" size={15} />}
                        </Link>
                    </li>
                ))}
            </ul>
        </Card>
    );
}

/* ─── How it works ─── */

function HowItWorks() {
    const box = 'flex-1 rounded-2xl border border-gray-200 bg-white p-4';
    const arrow = <LuArrowRight className="mx-auto shrink-0 rotate-90 text-gray-300 md:rotate-0" size={22} />;
    return (
        <section>
            <SectionTitle no="১" title="কীভাবে কাজ করে" sub="একই খবর দুই পথে যায়, তাই অ্যাড ব্লকার বা iPhone-এর বাধাতেও বিক্রি হারায় না।" />
            <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
                <div className={box}>
                    <LuMonitor className="mb-2 text-[var(--color-primary)]" size={20} />
                    <p className="text-sm font-semibold text-gray-900">কাস্টমারের ব্রাউজার</p>
                    <p className="mt-1 text-sm text-gray-600">Pixel আর Google-এর ট্যাগ পণ্য দেখা, কার্ট, চেকআউটের খবর পাঠায়। অ্যাড ব্লকার থাকলে এটা আটকে যায়।</p>
                </div>
                {arrow}
                <div className={box}>
                    <LuServer className="mb-2 text-[var(--color-primary)]" size={20} />
                    <p className="text-sm font-semibold text-gray-900">আমাদের সার্ভার</p>
                    <p className="mt-1 text-sm text-gray-600">একই খবর আবার পাঠায়, আর অর্ডারের খবর নিজেই পাঠায় সেভ করা অর্ডার থেকে। ফোন, ইমেইল কোড করে (SHA-256) পাঠায়।</p>
                </div>
                {arrow}
                <div className={box}>
                    <LuRadar className="mb-2 text-[var(--color-primary)]" size={20} />
                    <p className="text-sm font-semibold text-gray-900">Facebook · TikTok · Google</p>
                    <p className="mt-1 text-sm text-gray-600">দুই পথের খবরে একই নম্বর (event ID) থাকে, তাই ওরা একটা রেখে অন্যটা বাদ দেয়। দুইবার গোনা হয় না।</p>
                </div>
            </div>
            <Note>
                প্রতিটা প্ল্যাটফর্মের দুটো অংশ: <b>Browser tag</b> (শুধু আইডি লাগে) আর <b>Server sending</b> (আইডি + গোপন টোকেন + সুইচ চালু)।
                সবচেয়ে ভালো ফল পেতে দুটোই চালু রাখুন।
            </Note>
        </section>
    );
}

/* ─── Setup per platform ─── */

function Setup() {
    return (
        <section>
            <SectionTitle no="২" title="সেটআপ: কোন আইডি কোথা থেকে আনবেন" sub="প্রতিটা প্ল্যাটফর্মে নিজের অ্যাকাউন্টে লগইন করে নিচের ধাপগুলো করুন।" />
            <div className="grid gap-5 lg:grid-cols-3">
                <Card title={<span className="inline-flex items-center gap-2"><LuRadar className="text-blue-600" /> Facebook &amp; Instagram</span>} description="Meta Events Manager থেকে">
                    <Steps items={[
                        <><Path>business.facebook.com/events_manager</Path> খুলুন।</>,
                        <>বাঁ পাশে <Path>Data sources</Path> থেকে আপনার Pixel বাছুন (না থাকলে <Path>Connect data</Path> → <Path>Web</Path> দিয়ে বানান)।</>,
                        <><Path>Settings</Path> ট্যাবে উপরের সংখ্যাটা (Pixel ID বা Dataset ID, ১৫–১৬ অঙ্ক) কপি করুন।</>,
                        <>একই পাতায় <Path>Conversions API</Path> অংশে <Path>Generate access token</Path> চাপুন, টোকেনটা কপি করুন।</>,
                        <>এখানে <Link className="font-medium text-[var(--color-primary)] underline" href={PIXELS}>Facebook &amp; TikTok</Link> পাতায় Pixel ID বসিয়ে Save, তারপর নিচের ঘরে টোকেন বসিয়ে Save, তারপর সুইচ চালু।</>,
                    ]} />
                    <Note tone="warn">টোকেন একবারই দেখায়। কপি করে সরাসরি এখানে বসান, কাউকে WhatsApp বা চ্যাটে পাঠাবেন না।</Note>
                </Card>

                <Card title={<span className="inline-flex items-center gap-2"><LuChartLine className="text-orange-500" /> Google Analytics 4</span>} description="Google Analytics Admin থেকে">
                    <Steps items={[
                        <><Path>analytics.google.com</Path> খুলে নিচে বাঁয়ে <Path>Admin</Path> (গিয়ার) চাপুন।</>,
                        <><Path>Data collection and modification</Path> → <Path>Data streams</Path> থেকে ওয়েবসাইটের স্ট্রিম বাছুন।</>,
                        <>উপরে ডানে <b>Measurement ID</b> (<code>G-</code> দিয়ে শুরু) কপি করুন।</>,
                        <>একই পাতায় <Path>Measurement Protocol API secrets</Path> → <Path>Create</Path>, একটা নাম দিন (যেমন karmo-server), secret-টা কপি করুন।</>,
                        <>এখানে <Link className="font-medium text-[var(--color-primary)] underline" href={ANALYTICS}>Google Analytics</Link> পাতায় ID বসিয়ে Save, তারপর secret বসিয়ে Save, তারপর সুইচ চালু।</>,
                    ]} />
                    <Note tone="warn">Google Tag Manager-এর ভেতরে GA4 আগে থেকে বসানো থাকলে এখানে ID দেবেন না, নইলে প্রতিটা ভিজিট দুইবার গোনা হবে। শুধু secret-এর জন্য ID লাগবে, তখন আগে আমাদের জানান।</Note>
                </Card>

                <Card title={<span className="inline-flex items-center gap-2"><LuActivity className="text-gray-900" /> TikTok</span>} description="TikTok Ads Manager থেকে · ঐচ্ছিক">
                    <Steps items={[
                        <><Path>ads.tiktok.com</Path> খুলে উপরে <Path>Tools</Path> → <Path>Events</Path> → <Path>Web Events</Path>।</>,
                        <>আপনার Pixel বাছুন (না থাকলে <Path>Set up web events</Path> দিয়ে বানান)। নামের নিচের Pixel ID (বড় হাতের অক্ষর আর সংখ্যা) কপি করুন।</>,
                        <><Path>Settings</Path> ট্যাবে <Path>Generate Access Token</Path> চেপে টোকেন কপি করুন।</>,
                        <>এখানে <Link className="font-medium text-[var(--color-primary)] underline" href={PIXELS}>Facebook &amp; TikTok</Link> পাতায় TikTok Pixel ID আর টোকেন বসিয়ে সুইচ চালু করুন।</>,
                    ]} />
                    <Note>TikTok-এ অ্যাড না চালালে এটা খালি রাখুন। পরে চালু করলে এক ঘণ্টার মধ্যে গত ৭ দিনের কনফার্ম অর্ডার নিজে থেকে TikTok-এ চলে যায়।</Note>
                </Card>
            </div>
        </section>
    );
}

/* ─── What goes when ─── */

const YES = <LuCircleCheck className="mx-auto text-emerald-600" size={16} />;
const NO = <span className="block text-center text-gray-300">—</span>;
const cell = (v: React.ReactNode) => <td className="px-3 py-3 text-center text-sm">{v === true ? YES : v === false ? NO : <span className="text-xs text-gray-600">{v}</span>}</td>;

function Events() {
    const rows: { name: string; when: string; fb: React.ReactNode; tt: React.ReactNode; ga: React.ReactNode; how: string }[] = [
        { name: 'পেজ দেখা', when: 'প্রতিটা পাতা খুললে', fb: true, tt: true, ga: true, how: 'ব্রাউজার' },
        { name: 'পণ্য দেখা (ViewContent)', when: 'পণ্যের পাতা খুললে', fb: true, tt: true, ga: true, how: 'ব্রাউজার; Facebook ও TikTok-এ সার্ভারও' },
        { name: 'কার্টে নেওয়া (AddToCart)', when: 'Add to cart চাপলে', fb: true, tt: true, ga: true, how: 'ব্রাউজার; Facebook ও TikTok-এ সার্ভারও' },
        { name: 'চেকআউট শুরু (InitiateCheckout)', when: 'চেকআউট পাতা খুললে', fb: true, tt: true, ga: true, how: 'ব্রাউজার; Facebook ও TikTok-এ সার্ভারও' },
        { name: 'ফোন বা WhatsApp চাপা (Contact)', when: 'কল বা WhatsApp বোতামে চাপলে', fb: true, tt: true, ga: true, how: 'ব্রাউজার; Facebook ও TikTok-এ সার্ভারও' },
        { name: 'অর্ডার দিল (OrderPlaced)', when: 'ক্যাশ অন ডেলিভারি অর্ডার দিলে', fb: 'নিজস্ব', tt: true, ga: true, how: 'ব্রাউজার' },
        { name: 'বিক্রি (Purchase)', when: 'অনলাইনে টাকা দিলে সাথে সাথে; COD হলে স্টাফ Confirm করলে', fb: true, tt: true, ga: true, how: 'সার্ভার (+ অনলাইন পেমেন্টে ব্রাউজার)' },
        { name: 'ডেলিভারি হলো', when: 'অর্ডার Delivered হলে (কুরিয়ার বা স্টাফ)', fb: 'নিজস্ব', tt: false, ga: true, how: 'সার্ভার' },
        { name: 'ফেরত (Refund)', when: 'বিক্রির পরে বাতিল, রিটার্ন বা রিফান্ড হলে', fb: false, tt: false, ga: true, how: 'সার্ভার' },
    ];
    return (
        <section>
            <SectionTitle no="৩" title="কোন খবর কখন যায়" sub="সব নিজে থেকে যায়, কাউকে কিছু চাপতে হয় না।" />
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
                <table className="w-full min-w-[720px]">
                    <thead className="bg-gray-50">
                        <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <th className="px-4 py-3">খবর</th><th className="px-4 py-3">কখন</th>
                            <th className="px-3 py-3 text-center">Facebook</th><th className="px-3 py-3 text-center">TikTok</th><th className="px-3 py-3 text-center">Google</th>
                            <th className="px-4 py-3">কোন পথে</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.name} className="border-t border-gray-100">
                                <td className="px-4 py-3 text-sm font-medium text-gray-900">{r.name}</td>
                                <td className="px-4 py-3 text-sm text-gray-600">{r.when}</td>
                                {cell(r.fb)}{cell(r.tt)}{cell(r.ga)}
                                <td className="px-4 py-3 text-xs text-gray-500">{r.how}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
                <Card title="ক্যাশ অন ডেলিভারির নিয়ম">
                    <Bullets items={[
                        'COD অর্ডার দিলেই "বিক্রি" ধরা হয় না, শুধু "অর্ডার দিল" যায়।',
                        'স্টাফ Order Desk-এ Confirm করলে তখন "বিক্রি" যায়, Facebook, TikTok আর Google তিন জায়গায়।',
                        'তাই ফেক বা বাতিল অর্ডার অ্যাডের হিসাবে বিক্রি হয়ে ঢোকে না, আর Facebook আসল ক্রেতার মতো মানুষ খোঁজে।',
                        'বিক্রির পরে বাতিল, রিটার্ন বা রিফান্ড হলে Google-এর আয় থেকে টাকাটা বাদ যায়।',
                    ]} />
                </Card>
                <Card title="যেসব অর্ডার কখনো পাঠানো হয় না">
                    <Bullets items={[
                        'ফোনে বা দোকানে নেওয়া অর্ডার (Order Desk থেকে বানানো)। তবে Facebook & TikTok পাতার Meta কার্ডে "Also send orders taken at the desk" সুইচ চালু করলে এগুলো শুধু Facebook-এ যায়, কাস্টমারের ফোন নম্বর গোপন কোডে। Facebook তখন মিলিয়ে দেখে কোন অ্যাড দেখে লোকটা ফোন করেছিল।',
                        'মার্কেটপ্লেসের অর্ডার (Othoba, CartUp ইত্যাদি)।',
                        'ফেক হিসেবে চিহ্নিত অর্ডার, নমুনা ও TEST অর্ডার, আর ডেমো পেমেন্ট।',
                        'অর্ডার দেওয়ার ৭ দিন পরে Confirm হলে বিক্রি পাঠানো হয় না। Facebook এত পুরনো খবর নেয় না, আর আজকের বিক্রি হিসেবে দেখাত। (আগে পাঠানো বিক্রির ডেলিভারি আর ফেরতের খবর পরেও যায়।)',
                    ]} />
                </Card>
            </div>
        </section>
    );
}

/* ─── Reading the report ─── */

function Reading() {
    const parts: { name: string; what: React.ReactNode }[] = [
        { name: 'All · Meta · Google · TikTok', what: <>উপরে ডানে প্ল্যাটফর্ম বাছুন। <b>Meta</b> = Facebook, Instagram, Messenger, WhatsApp; <b>Google</b> = Google সার্চ আর YouTube; <b>TikTok</b>। বাছলে পুরো পাতার ভিজিটর, অর্ডার আর পাঠানো খবর শুধু সেই প্ল্যাটফর্মের হয়ে যায়।</> },
        { name: 'Today · 7 days · 30 days · Filter', what: <>পাশে সময় বাছুন। <b>Filter</b>-এ আরও আছে: This month, Last 6 months, Last 1 year, Lifetime, আর নিচে <b>Date range</b>: কোন তারিখ থেকে কোন তারিখ, বসিয়ে Apply চাপুন।</> },
        { name: 'উপরের চার কার্ড', what: 'Visitors (কতজন এলো), Website orders, Confirmed sales (Facebook-Google-এ বিক্রি হিসেবে যা গেছে) আর Waiting to be confirmed (ফোনে কনফার্মের অপেক্ষায়)।' },
        { name: 'Day by day চার্ট', what: <>প্রতিদিনের ঢেউ। উপরের বোতামে বাছুন <b>Visitors, Product views, Add to cart</b> বা <b>Orders</b>। কোনো দিনের উপর মাউস রাখলে সেদিনের সব সংখ্যা আসে। ৩ মাসের বেশি বাছলে প্রতি মাসের যোগফল দেখায়।</> },
        { name: 'Visitor steps (ডানের কার্ড)', what: 'সাইটে এলো → পণ্য দেখল → কার্টে নিল → চেকআউটে গেল → অর্ডার দিল → কনফার্ম। পাশের % মানে আগের ধাপের কত ভাগ পরের ধাপে গেল। যেখানে % হঠাৎ কম, সমস্যা সেখানে।' },
        { name: 'Facebook · Google · TikTok কার্ড', what: 'প্রতিটাকে আমাদের সার্ভার কয়টা খবর পাঠাল আর কয়টা ব্যর্থ হলো। ব্যর্থ ০ থাকলেই ভালো।' },
        { name: 'Orders by source', what: <>কোন মাধ্যম থেকে কত অর্ডার। মাধ্যমের বোতামে চাপলে শুধু সেটা দেখায়; <b>All / Ads / Free</b> দিয়ে অ্যাড আর ফ্রি আলাদা করুন। নিচে ৫ নম্বর অংশে বিস্তারিত।</> },
        { name: 'Waiting to be confirmed', what: 'যে অর্ডারগুলো এখনো কনফার্ম হয়নি, পুরনোগুলো আগে। কনফার্ম করলেই সেটা বিক্রি হিসেবে Facebook-Google-এ যায়।' },
        { name: 'Products: looked at, added to cart', what: 'কোন পণ্য কতবার দেখা হলো আর তার কত ভাগ কার্টে গেল। নীল দাগ = দেখা, লাল = কার্টে নেওয়া।' },
        { name: 'Recent failures', what: 'যে খবর যায়নি। নিজে থেকে আবার চেষ্টা হয়; অর্ডারে চাপলে অর্ডারের পাতায় "Send again" পাবেন।' },
    ];
    const sums: { q: string; how: React.ReactNode }[] = [
        { q: 'কত ভাগ ভিজিটর কেনে?', how: <>Website orders ÷ Visitors × ১০০। কার্ডের নিচেই লেখা থাকে। অনলাইন দোকানে সাধারণত ১–৩%।</> },
        { q: 'কোন মাধ্যম সবচেয়ে ভালো?', how: <>Orders by source-এ শুধু অর্ডার নয়, <b>Confirmed %</b> আর <b>Delivered</b> দেখুন। বেশি অর্ডার কিন্তু কম কনফার্ম মানে ভুয়া বা অনাগ্রহী কাস্টমার।</> },
        { q: 'একটা বিক্রিতে অ্যাডের খরচ কত?', how: <>Ads Manager থেকে ওই সময়ের মোট খরচ নিন, ভাগ করুন রিপোর্টের ওই মাধ্যমের <b>Confirmed</b> সংখ্যা দিয়ে। Facebook নিজে যা দেখায় তার সাথে মিলিয়ে নিন।</> },
        { q: 'কোন পণ্যে সমস্যা?', how: 'অনেক view কিন্তু কার্ট ২–৩%-এর কম: দাম, ছবি, সাইজ বা বর্ণনা দেখুন।' },
        { q: 'চেকআউটে গিয়ে কেনে না?', how: 'Went to checkout থেকে Placed an order-এ % অনেক কমলে ডেলিভারি চার্জ, পেমেন্ট অপশন বা ফর্মটা দেখুন।' },
    ];
    return (
        <section>
            <SectionTitle no="৪" title="রিপোর্ট কীভাবে দেখবেন, ফিল্টার আর হিসাব করবেন" sub="Ad tracking → Tracking report পাতার প্রতিটা অংশ, উপর থেকে নিচে।" />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <Card title="পাতার কোন অংশে কী">
                    <dl className="divide-y divide-gray-100">
                        {parts.map((p) => (
                            <div key={p.name} className="grid gap-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                                <dt className="text-sm font-semibold text-gray-900">{p.name}</dt>
                                <dd className="text-[13px] leading-relaxed text-gray-600">{p.what}</dd>
                            </div>
                        ))}
                    </dl>
                </Card>
                <Card title="সহজ হিসাব">
                    <ul className="space-y-3">
                        {sums.map((s) => (
                            <li key={s.q}>
                                <p className="text-sm font-semibold text-gray-900">{s.q}</p>
                                <p className="mt-0.5 text-[13px] leading-relaxed text-gray-600">{s.how}</p>
                            </li>
                        ))}
                    </ul>
                    <Note>ভিজিটরের মোট সংখ্যা ৪০ দিন আর ব্যর্থ খবরের তালিকা ৬০ দিন রাখা হয়। তাই ৬ মাস, ১ বছর বা Lifetime বাছলে এই দুটোয় শুধু শেষ ৪০/৬০ দিনের হিসাব আসে। অর্ডার, পণ্য দেখা আর কার্টের হিসাব পুরো সময়ের।</Note>
                </Card>
            </div>
        </section>
    );
}

/* ─── Where orders come from ─── */

function Sources() {
    return (
        <section>
            <SectionTitle no="৫" title="কোন মাধ্যম থেকে অর্ডার এল" sub="রিপোর্টের Orders by source অংশ। মাধ্যমে চাপলে শুধু সেটার অর্ডার দেখায়, Ads / Free দিয়ে অ্যাড আর ফ্রি আলাদা হয়।" />
            <div className="grid gap-5 lg:grid-cols-2">
                <Card title="মাধ্যম কীভাবে চেনা হয়">
                    <Steps items={[
                        <>লিংকের <b>UTM ট্যাগ</b> (utm_source=instagram, youtube, whatsapp…) থাকলে সেটাই ধরা হয়। সবচেয়ে নির্ভুল।</>,
                        'না থাকলে অ্যাডের ক্লিক আইডি: Facebook, Google বা TikTok।',
                        'না থাকলে কোন অ্যাপের ভেতরের ব্রাউজারে সাইট খুলেছে: Instagram, Facebook, Messenger, TikTok।',
                        'না থাকলে কোন সাইট থেকে এসেছে: YouTube, Google সার্চ, অন্য ওয়েবসাইট।',
                        <>কিছুই না পেলে <b>Direct</b>: ঠিকানা টাইপ করে, বুকমার্ক থেকে, বা WhatsApp/SMS-এর লিংক থেকে। WhatsApp সাধারণত কোন জায়গা থেকে এল বলে না।</>,
                    ]} />
                </Card>
                <Card title="প্রতিটা লিংকে UTM লাগান (পরামর্শ)">
                    <p className="mb-3 text-sm text-gray-600">যেখানেই সাইটের লিংক দেবেন, শেষে ট্যাগ জুড়ে দিন। তাহলে WhatsApp, YouTube বা কোন ক্যাম্পেইন থেকে এল নিশ্চিত বোঝা যাবে।</p>
                    <ul className="space-y-2 text-[13px]">
                        <li><span className="text-gray-500">WhatsApp:</span> <Path>karmo.info/?utm_source=whatsapp&amp;utm_medium=chat</Path></li>
                        <li><span className="text-gray-500">YouTube ভিডিও:</span> <Path>karmo.info/?utm_source=youtube&amp;utm_medium=video</Path></li>
                        <li><span className="text-gray-500">Facebook অ্যাড:</span> Ads Manager → Ad → <Path>URL parameters</Path>-এ লিখুন <Path>utm_source={'{{site_source_name}}'}&amp;utm_medium=paid&amp;utm_campaign={'{{campaign.name}}'}</Path></li>
                    </ul>
                    <Note>utm_medium-এ cpc, paid বা ads লিখলে রিপোর্টে সেটা &ldquo;Ad&rdquo; হিসেবে আসে, না লিখলে &ldquo;Free&rdquo;।</Note>
                </Card>
            </div>
        </section>
    );
}

/* ─── Testing ─── */

function Testing() {
    return (
        <section>
            <SectionTitle no="৬" title="চালুর পরে পরীক্ষা" sub="প্রথমবার চালু করে একবার মিলিয়ে নিন, তারপর আর দরকার নেই।" />
            <Note>সবার আগে প্রতিটা প্ল্যাটফর্মের কার্ডে <b>Test connection</b> চাপুন। সবুজ &ldquo;Working&rdquo; এলে আইডি আর টোকেন ঠিক আছে; লাল এলে কোনটা ভুল তা লেখা থাকে। এতে রিপোর্টে কোনো ভুয়া বিক্রি যোগ হয় না।</Note>
            <div className="mt-4 grid gap-5 lg:grid-cols-3">
                <Card title={<span className="inline-flex items-center gap-2"><LuFlaskConical /> Facebook</span>}>
                    <Steps items={[
                        <>Events Manager → আপনার Pixel → <Path>Test events</Path> ট্যাব খুলুন।</>,
                        <>সার্ভারের অংশে দেখানো <b>Test event code</b> (যেমন TEST12345) কপি করে Facebook &amp; TikTok পাতার Test code ঘরে বসিয়ে Save করুন।</>,
                        <>Test events পাতার <Path>Test browser events</Path> ঘরে সাইটের ঠিকানা লিখে <Path>Open website</Path> চাপুন। খোলা ট্যাবে একটা পণ্য দেখুন, কার্টে নিন। কয়েক সেকেন্ডে Browser আর Server দুটো খবরই আসবে।</>,
                        <>শেষে Test code ঘরটা <b>খালি করে Save করুন</b>।</>,
                    ]} />
                    <Note tone="warn">Test code বসানো থাকলে সব কাস্টমারের সার্ভারের খবরেই সেটা যায়, আর সেগুলো আসল হিসাবেও গোনা হয়। তাই টেস্ট ১০–১৫ মিনিটে শেষ করে কোড মুছে দিন, আর টেস্টে আসল অর্ডার দেবেন না।</Note>
                </Card>
                <Card title={<span className="inline-flex items-center gap-2"><LuFlaskConical /> Google Analytics</span>}>
                    <Steps items={[
                        <>analytics.google.com → <Path>Reports</Path> → <Path>Realtime</Path> খুলুন।</>,
                        'নিজের ফোনে সাইটে কয়েকটা পাতা ঘুরুন। এক মিনিটের মধ্যে Realtime-এ আপনাকে দেখাবে।',
                        'অর্ডারের খবর (purchase) রিপোর্টে আসতে ২৪ থেকে ৪৮ ঘণ্টা লাগে, এটা Google-এর নিয়ম।',
                    ]} />
                </Card>
                <Card title={<span className="inline-flex items-center gap-2"><LuFlaskConical /> TikTok</span>}>
                    <Steps items={[
                        <>Events → Web Events → আপনার Pixel → <Path>Test Events</Path> খুলুন।</>,
                        'সেখানকার test event code Facebook & TikTok পাতার TikTok-এর Test code ঘরে বসান।',
                        'সাইটে একটা পণ্য দেখে মিলিয়ে নিন, তারপর Test code মুছে Save করুন।',
                    ]} />
                </Card>
            </div>
        </section>
    );
}

/* ─── Troubleshooting ─── */

function Problems() {
    const rows: { what: string; why: string; fix: React.ReactNode }[] = [
        { what: 'রিপোর্টে লাল সতর্কবার্তা: পরপর কয়েকবার ব্যর্থ', why: 'টোকেন বাতিল হয়েছে, Pixel মুছে গেছে বা অ্যাকাউন্টে অনুমতি বদলেছে। টোকেন বাতিলের উত্তর এলে প্রথমবারেই সতর্কবার্তা দেখায়।', fix: 'প্ল্যাটফর্ম থেকে নতুন টোকেন বানিয়ে বসান। ৫ ঘণ্টার মধ্যে বসালে ব্যর্থ খবরগুলো নিজে থেকে যাবে; তার পরে রিপোর্টের Recent failures থেকে অর্ডার খুলে "Send again" চাপুন।' },
        { what: 'অবস্থা "Partly on"', why: 'আইডি আছে কিন্তু টোকেন নেই, বা টোকেন আছে কিন্তু সুইচ বন্ধ।', fix: 'উপরের কার্ডে চাপুন, যেটা বাকি সেটা বসান।' },
        { what: 'অর্ডারের চেয়ে Facebook-এ বিক্রি কম', why: 'COD অর্ডার Confirm না হওয়া পর্যন্ত বিক্রি ধরা হয় না।', fix: <>রিপোর্টের <Link className="text-[var(--color-primary)] underline" href={REPORT}>&ldquo;Orders waiting to be confirmed&rdquo;</Link> দেখুন।</> },
        { what: 'Facebook-এ একই খবর দুইবার', why: 'Tag Manager-এর ভেতরেও Pixel বসানো আছে।', fix: 'Tag Manager থেকে Pixel ট্যাগ সরান, অথবা এখানকার Pixel ID খালি করুন। দুই জায়গায় রাখবেন না।' },
        { what: 'একটা অর্ডারে "Failed"', why: 'প্ল্যাটফর্ম ওই সময় সাড়া দেয়নি।', fix: 'নিজে থেকে ৫, ১৫, ৬০ ও ২৪০ মিনিট পরে আবার চেষ্টা হয়। তাড়া থাকলে অর্ডারের পাতায় "Send again" চাপুন।' },
        { what: 'নতুন প্ল্যাটফর্ম চালু করলাম, আগের অর্ডার যায়নি', why: 'সার্ভার প্রতি ঘণ্টায় একবার খোঁজে।', fix: 'এক ঘণ্টা অপেক্ষা করুন: গত ৭ দিনের (Google-এ ৩ দিনের) কনফার্ম অর্ডার নিজে থেকে চলে যায়। তাড়া থাকলে অর্ডারের পাতায় "Send what is missing" চাপুন।' },
        { what: 'Google-এ অনলাইন পেমেন্টের বিক্রি দুইবার', why: 'Tag Manager-এর GA4 ট্যাগও purchase পাঠাচ্ছে, আর আমাদের সার্ভারও।', fix: 'Tag Manager-এর GA4 purchase ট্যাগে শর্ত দিন: server_sent সমান true হলে চলবে না। (সাইটের নিজের GA4 এটা আগেই বাদ দেয়।)' },
    ];
    return (
        <section>
            <SectionTitle no="৭" title="সমস্যা হলে" />
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
                <table className="w-full min-w-[720px]">
                    <thead className="bg-gray-50">
                        <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <th className="px-4 py-3"><span className="inline-flex items-center gap-1.5"><LuCircleAlert /> যা দেখছেন</span></th>
                            <th className="px-4 py-3">কেন</th>
                            <th className="px-4 py-3"><span className="inline-flex items-center gap-1.5"><LuWrench /> যা করবেন</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.what} className="border-t border-gray-100 align-top">
                                <td className="px-4 py-3 text-sm font-medium text-gray-900">{r.what}</td>
                                <td className="px-4 py-3 text-sm text-gray-600">{r.why}</td>
                                <td className="px-4 py-3 text-sm text-gray-700">{r.fix}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

function Safety() {
    return (
        <section>
            <SectionTitle no="৮" title="নিরাপত্তা ও গোপনীয়তা" />
            <Card title={<span className="inline-flex items-center gap-2"><LuShieldCheck className="text-emerald-600" /> যা মেনে চলা হয়</span>}>
                <Bullets items={[
                    'এই মেনু শুধু সুপার অ্যাডমিন খুলতে পারেন।',
                    'টোকেন আর secret একবার সেভ হলে আর কোথাও দেখা যায় না, এমনকি এই পাতাতেও না। শুধু "Key saved" লেখা থাকে।',
                    'কাস্টমারের ফোন, ইমেইল, নাম, শহর কোড করে (SHA-256) পাঠানো হয়। IP আর ব্রাউজারের নাম Facebook ও TikTok-এ খোলা যায়, ওদের নিয়মে। Google পায় শুধু আমাদের ভেতরের অ্যাকাউন্ট নম্বর। পুরো ঠিকানা, পেমেন্টের তথ্য আর অর্ডারের নোট কখনো যায় না।',
                    'রিপোর্টে শুধু সংখ্যা থাকে। ভিজিটর গোনার নম্বরটা এলোমেলো; আমাদের সার্ভার ৪০ দিন পরে মুছে ফেলে।',
                    'ওয়েবসাইটের Privacy পাতায় এসব কাস্টমারের জন্য লেখা আছে।',
                ]} />
            </Card>
        </section>
    );
}

export default function TrackingGuidePage() {
    return (
        <div className="space-y-10">
            <div>
                <PageHeader
                    title="Setup guide"
                    subtitle="Facebook, TikTok আর Google-এ বিক্রির হিসাব ঠিকমতো পৌঁছানোর পুরো নিয়ম।"
                    actions={<Btn href={REPORT}>Tracking report</Btn>}
                />
            </div>
            <Checklist />
            <HowItWorks />
            <Setup />
            <Events />
            <Reading />
            <Sources />
            <Testing />
            <Problems />
            <Safety />
        </div>
    );
}
