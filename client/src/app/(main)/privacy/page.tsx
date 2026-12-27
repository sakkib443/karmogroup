import type { Metadata } from 'next';
import { pageMetadata } from '@/config/site';
import LegalPageLayout from '@/components/shared/LegalPageLayout';

export const metadata: Metadata = pageMetadata({
    title: "Privacy Policy",
    description: "How Karmo Group collects, uses and protects your personal information when you visit karmogroup.com or place an order.",
    path: "/privacy",
});

const CONTENT = `
<p>Karmo Group respects your privacy and is committed to protecting your personal information. This Privacy Policy explains what we collect, how we use it, and the choices you have when you visit or shop at karmogroup.com.</p>

<h2><span class="text-brand">1. Information</span> We Collect</h2>
<ul>
  <li><strong>Personal Details:</strong> Your name, email address, phone number, and shipping and billing addresses, provided when you place an order or create an account.</li>
  <li><strong>Transaction Details:</strong> Payment confirmations for your orders. We do not store full card numbers or banking passwords.</li>
  <li><strong>Technical Data:</strong> IP address, browser type, device information, and browsing activity collected through cookies.</li>
</ul>

<h2><span class="text-brand">2. How We Use</span> Your Information</h2>
<ul>
  <li><strong>Order Fulfilment:</strong> To process and deliver your orders, including shipping and returns.</li>
  <li><strong>Communication:</strong> To send order updates, customer-service replies, and — for subscribers — promotional offers.</li>
  <li><strong>Improvement:</strong> To improve our website and your overall shopping experience.</li>
  <li><strong>Security:</strong> To prevent fraud and keep our systems secure.</li>
</ul>

<h2><span class="text-brand">3. Data Sharing</span> &amp; Security</h2>
<ul>
  <li><strong>No Selling:</strong> We do not sell, rent, or trade your personal information to third parties.</li>
  <li><strong>Trusted Partners:</strong> We share only the essential details needed to fulfil your order with trusted partners such as payment gateways and delivery services.</li>
  <li><strong>Protection:</strong> We apply appropriate security measures to protect your data against unauthorised access.</li>
</ul>

<h2><span class="text-brand">4. Cookies</span></h2>
<ul>
  <li><strong>Purpose:</strong> Cookies help us remember your preferences and the items in your cart, and tell us which of our advertisements brought you to the site (see section 5).</li>
  <li><strong>Advertising cookies:</strong> Facebook (Meta), TikTok and Google set cookies such as <code>_fbp</code>, <code>_fbc</code>, <code>_ttp</code> and <code>_ga</code>. Our own server renews these cookies so they last up to about 13 months. They contain a random number, not your name or phone number.</li>
  <li><strong>Your Control:</strong> You can delete or block cookies in your browser settings, though some features of the site may then be limited.</li>
</ul>

<h2><span class="text-brand">5. Advertising</span> &amp; Measurement</h2>
<p>We advertise on Facebook, Instagram, TikTok and Google. To learn which advertisements lead to real orders, and to show our ads to people likely to be interested, our website and our server tell these platforms about some of the things visitors do on our website:</p>
<ul>
  <li><strong>What is shared:</strong> pages and products viewed, items added to the cart, starting checkout, tapping our phone or WhatsApp links, and orders placed, confirmed, delivered or returned, with the products and the amount.</li>
  <li><strong>Details sent with an order:</strong> your phone number, email address, name and city (Facebook), or your phone number and email address (TikTok), are turned into a one-way code (SHA-256 hashing) before they leave our server, so the platforms can match the order to their own users without receiving the details themselves. Google receives only our internal account number, not your contact details. Your IP address and browser type are also sent to Facebook and TikTok with these events, as they require.</li>
  <li><strong>Not shared:</strong> your full address, payment details and order notes are never sent to advertising platforms.</li>
  <li><strong>Our own counts:</strong> we count visits, product views and cart additions on our own server to improve the shop. These counts use a random visitor number kept in your browser, not your name or phone number; our server deletes the visitor number after 40 days and keeps only the daily totals.</li>
  <li><strong>The platforms' rules:</strong> Meta, TikTok and Google use this information under their own privacy policies. You can manage the ads you see in your Facebook, Instagram, TikTok and Google account settings.</li>
</ul>

<h2><span class="text-brand">6. Contact</span> Us</h2>
<p>If you have any questions about this Privacy Policy or your personal data, please email us at <a href="mailto:info@karmogroup.com">info@karmogroup.com</a>.</p>
`;

export default function PrivacyPage() {
    return (
        <LegalPageLayout
            slug="privacy"
            fallbackTitle="Privacy Policy"
            heading="Privacy Policy – Karmo Group"
            fallbackContent={CONTENT}
        />
    );
}
