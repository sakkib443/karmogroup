/* eslint-disable @next/next/no-img-element */
"use client";

import React from 'react';
import { LuMapPin, LuPackageCheck, LuPhoneCall, LuShoppingBag, LuTruck, LuUser, LuPhone, LuWallet } from 'react-icons/lu';
import { tk } from '@/components/karmo/shop/ShopChrome';
import { useGlobal } from '@/cms/CmsProvider';
import { contact as contactSection, telHref } from '@/cms/pages/global';
import { brandOf } from './gateways';
import { useLastOrder } from './lastOrder';

const card = 'rounded-sm border border-ink/10 bg-white shadow-[0_2px_16px_rgba(34,34,34,0.05)]';

function Head({ icon, title, right }: { icon: React.ReactNode; title: string; right?: React.ReactNode }) {
    return (
        <header className="flex items-center gap-3 border-b border-ink/8 px-5 py-4 sm:px-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-brand/10 text-brand">{icon}</span>
            <h2 className="flex-1 text-[17px] font-semibold text-ink">{title}</h2>
            {right}
        </header>
    );
}

/** Call → pack → deliver: what the customer should expect now. */
function NextSteps({ days, cash }: { days?: string; cash: boolean }) {
    const steps = [
        { icon: <LuPhoneCall size={22} />, title: 'We call you', text: 'Our team calls to confirm the order, then sends you an SMS.' },
        { icon: <LuPackageCheck size={22} />, title: 'We prepare it', text: 'Your order is packed and handed to the courier.' },
        { icon: <LuTruck size={22} />, title: 'It reaches you', text: `${days ? `Delivery takes about ${days}.` : 'The courier brings it to your door.'}${cash ? ' Pay in cash then.' : ''}` },
    ];
    return (
        <section className={card}>
            <h2 className="px-5 pt-5 text-[17px] font-semibold text-ink sm:px-6 sm:pt-6">What happens next</h2>
            <ol className="grid gap-6 p-5 sm:p-6 md:grid-cols-3 md:gap-8">
                {steps.map((s, i) => (
                    <li key={s.title} className="relative flex gap-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">{s.icon}</span>
                        <span>
                            <span className="block text-[15px] font-semibold text-ink">{i + 1}. {s.title}</span>
                            <span className="mt-1 block text-sm leading-relaxed text-ink/60">{s.text}</span>
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

/** Under the thank-you: the next steps, then the order and where it goes (when this tab knows it). */
export default function OrderDetails({ orderNo, method, paid = false }: { orderNo?: string; method?: string; paid?: boolean }) {
    const order = useLastOrder(orderNo);
    const info = useGlobal('contact', contactSection.defaults) as { hotline?: string; hours?: string };
    const payBy = method || order?.method;
    const cash = payBy === 'cod' && !paid;

    return (
        <div className="space-y-6">
            <NextSteps days={order?.days} cash={cash} />

            {order && (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
                    <section className={card}>
                        <Head icon={<LuShoppingBag size={20} />} title="Your order" right={<span className="text-sm text-ink/55">{order.orderNo}</span>} />
                        <ul className="divide-y divide-ink/8 px-5 sm:px-6">
                            {order.items.map((i, n) => (
                                <li key={n} className="flex items-center gap-4 py-4">
                                    {i.image
                                        ? <img src={i.image} alt={i.name} className="h-[72px] w-[72px] shrink-0 rounded-sm border border-ink/8 bg-ink/[0.03] object-contain p-1" />
                                        : <span className="h-[72px] w-[72px] shrink-0 rounded-sm bg-ink/[0.04]" />}
                                    <span className="min-w-0 flex-1">
                                        <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{i.name}</span>
                                        <span className="mt-1 block text-[13px] text-ink/55">{[i.detail, `Qty ${i.quantity}`].filter(Boolean).join(' · ')}</span>
                                    </span>
                                    <span className="shrink-0 text-[15px] font-semibold tabular-nums text-ink">{tk(i.price * i.quantity)}</span>
                                </li>
                            ))}
                        </ul>
                        <dl className="space-y-2.5 border-t border-ink/10 px-5 py-5 text-sm sm:px-6">
                            <div className="flex justify-between"><dt className="text-ink/60">Subtotal</dt><dd className="tabular-nums text-ink">{tk(order.subtotal)}</dd></div>
                            {order.discount > 0 && <div className="flex justify-between text-[#15803d]"><dt>Coupon</dt><dd className="tabular-nums">−{tk(order.discount)}</dd></div>}
                            <div className="flex justify-between"><dt className="text-ink/60">Delivery</dt><dd className="tabular-nums text-ink">{order.delivery > 0 ? tk(order.delivery) : 'Free'}</dd></div>
                            <div className="flex items-baseline justify-between border-t border-ink/10 pt-4">
                                <dt className="text-[15px] font-semibold text-ink">{paid ? 'Paid' : 'Total to pay'}</dt>
                                <dd className="text-[26px] font-bold leading-none tabular-nums tracking-tight text-brand">{tk(order.total)}</dd>
                            </div>
                        </dl>
                    </section>

                    <section className={card}>
                        <Head icon={<LuMapPin size={20} />} title="Delivery and payment" />
                        <ul className="space-y-4 p-5 text-[15px] text-ink sm:p-6">
                            <li className="flex gap-3"><LuUser size={18} className="mt-0.5 shrink-0 text-ink/45" /> <span className="min-w-0 break-words font-semibold">{order.to.name}</span></li>
                            <li className="flex gap-3"><LuPhone size={18} className="mt-0.5 shrink-0 text-ink/45" /> {order.to.phone}</li>
                            <li className="flex gap-3"><LuMapPin size={18} className="mt-0.5 shrink-0 text-ink/45" /> <span className="min-w-0 break-words">{[order.to.address, order.to.area, order.to.city].filter(Boolean).join(', ')}</span></li>
                            <li className="flex gap-3 border-t border-ink/10 pt-4"><LuWallet size={18} className="mt-0.5 shrink-0 text-ink/45" /> <span>{brandOf(payBy).name}{paid ? ', paid' : ''}</span></li>
                        </ul>
                    </section>
                </div>
            )}

            {info.hotline ? (
                <p className="text-center text-sm text-ink/60">
                    Need to change something? Call <a href={telHref(info.hotline)} className="font-semibold text-brand hover:underline">{info.hotline}</a>{info.hours ? `, ${info.hours}` : ''}
                </p>
            ) : null}
        </div>
    );
}
