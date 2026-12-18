import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            // Private or per-visitor pages: nothing there belongs in search results.
            disallow: ['/dashboard', '/cart', '/checkout', '/payment', '/wishlist', '/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/auto-login'],
        },
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
