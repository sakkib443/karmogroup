"use client";

/**
 * Loads Google Tag Manager, GA4, Meta Pixel and TikTok Pixel on the storefront —
 * each only when its ID is set under Digital marketing — and tells them about
 * client-side page changes, which a single-page app does not do on its own.
 *
 * Mounted in the storefront layout only, so admin and dashboard pages are never
 * tracked. IDs are re-checked here even though the server already validated them:
 * they are written into inline scripts, so nothing but an exact ID may get through.
 */
import { useEffect } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { cleanMarketingIds, countPageView, pageViewId, trackContact, trackPageView, type MarketingIds } from '@/lib/marketing';
import { captureLanding, visitorId } from '@/lib/attribution';

/** The last page counted, shared by both layouts' copies of this component. */
let lastPath: string | null = null;

export default function MarketingTags({ ids: raw }: { ids: MarketingIds }) {
    const ids = cleanMarketingIds(raw);
    const ga4Server = raw?.ga4Server === true;
    const { gtmId, ga4Id, metaPixelId, tiktokPixelId } = ids;

    // Set while rendering, not in an effect: a product page's own effect (ViewContent) runs
    // before this layout's effects, and must already see these. Browser only.
    if (typeof window !== 'undefined') {
        /* eslint-disable react-hooks/immutability, @typescript-eslint/no-explicit-any -- on purpose: see above */
        // Our server passes Meta and TikTok events on (server-side tracking) when a pixel is set.
        (window as any).__karmoTrack = { server: Boolean(metaPixelId || tiktokPixelId), ga4Id, ga4Server };
        // The random visitor ID exists before the pixels start, so they are given it (external_id).
        visitorId();
        // Keep the ad's click IDs and UTM tags of this address, once per address.
        if ((window as any).__karmoLanding !== window.location.href) {
            (window as any).__karmoLanding = window.location.href;
            captureLanding();
        }
        /* eslint-enable react-hooks/immutability, @typescript-eslint/no-explicit-any */
    }

    // Each tracker counts the first page when it loads; only later client-side
    // navigations need to be reported here.
    // Module-level, not per instance: each storefront layout has its own MarketingTags, and
    // moving between them must still count a page once.
    const pathname = usePathname();
    useEffect(() => {
        if (lastPath === pathname) return;
        const first = lastPath === null;
        lastPath = pathname;
        // One ID for the pixel's PageView and our server's copy of it.
        const eventId = pageViewId(first);
        countPageView(eventId);
        if (!first) trackPageView(pathname, eventId);
    }, [pathname]);

    // Every phone and WhatsApp link on the shop, wherever it is (header, footer, product
    // pages, the floating button): one listener here instead of one per button.
    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
            if (!a) return;
            const href = a.getAttribute('href') || '';
            if (/^tel:/i.test(href)) trackContact('phone');
            else if (/^(https?:)?\/\/(wa\.me|api\.whatsapp\.com|(web\.)?whatsapp\.com)\//i.test(href) || /^whatsapp:/i.test(href)) trackContact('whatsapp');
        };
        document.addEventListener('click', onClick, true);
        return () => document.removeEventListener('click', onClick, true);
    }, []);

    return (
        <>
            {gtmId && (
                <>
                    <Script id="gtm" strategy="afterInteractive">{`
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');
`}</Script>
                    <noscript>
                        <iframe src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`} height="0" width="0" style={{ display: 'none', visibility: 'hidden' }} />
                    </noscript>
                </>
            )}

            {ga4Id && (
                <>
                    <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`} strategy="afterInteractive" />
                    <Script id="ga4" strategy="afterInteractive">{`
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}');
`}</Script>
                </>
            )}

            {/* disablePushState: the pixel would send its own PageView on every page change, with no
                event ID; ours (trackPageView) carries the ID our server's copy uses. Started once. */}
            {metaPixelId && (
                <Script id="meta-pixel" strategy="afterInteractive">{`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState=true;
if(!window.__karmoPx){window.__karmoPx=1;fbq('init','${metaPixelId}',(function(){try{var v=localStorage.getItem('karmo_vid');return v?{external_id:v}:{}}catch(e){return {}}})());if(typeof window.__karmoPv!=='string')window.__karmoPv='pv_'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);fbq('track','PageView',{},{eventID:window.__karmoPv});}
`}</Script>
            )}

            {tiktokPixelId && (
                <Script id="tiktok-pixel" strategy="afterInteractive">{`
!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};ttq.load('${tiktokPixelId}');try{var kv=localStorage.getItem('karmo_vid');if(kv)ttq.identify({external_id:kv})}catch(e){}ttq.page();}(window,document,'ttq');
`}</Script>
            )}
        </>
    );
}
