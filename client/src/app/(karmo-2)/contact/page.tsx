import ContactPage from "@/components/karmo/contact/ContactPage";
import { contactFaqs } from "@/components/karmo/contact/contactData";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, faqSchema, organizationSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "Contact Karmo Group | Call, WhatsApp or Visit Us",
  description:
    "Talk to Karmo Group for foam, mattress, HomeTex and chemical enquiries. Call 01713483284, email info@karmogroup.com, or visit our Motijheel head office.",
  path: "/contact",
  image: "/pages/home/hero/home-hero-slide-living-scandi-v3-hq.webp",
  imageAlt: "Warm living room with a cream sofa, wood shelves and round coffee table",
});

/* The head office as the page shows it (contactDefaults.office). */
const organization = {
  ...organizationSchema(),
  address: {
    "@type": "PostalAddress",
    streetAddress: "Ibrahim Chamber, 4th Floor, 95 Motijheel",
    addressLocality: "Dhaka",
    postalCode: "1000",
    addressCountry: "BD",
  },
};

export default function Page() {
  return (
    <>
      <JsonLd data={[organization, breadcrumbSchema([["Contact Us", "/contact"]]), faqSchema(contactFaqs.items)]} />
      <ContactPage />
    </>
  );
}
