import ContactPage from "@/components/karmo/contact/ContactPage";
import { contactDefaults, contactFaqs } from "@/components/karmo/contact/contactData";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, faqSchema, headOfficeSchema, organizationSchema } from "@/lib/schema";
import { getSiteContent } from "@/lib/siteContent.server";

export const metadata = pageMetadata({
  title: "Contact Karmo Group | Call, WhatsApp or Visit Us",
  description:
    "Talk to Karmo Group for foam, mattress, HomeTex and chemical enquiries. Call 01713483284, email info@karmogroup.com, or visit our Motijheel head office.",
  path: "/contact",
  image: "/pages/home/hero/home-hero-slide-living-scandi-v3-hq.webp",
  imageAlt: "Warm living room with a cream sofa, wood shelves and round coffee table",
});

/* The head office schema reads the same contact details the page shows (Admin → Site content → Contact, else contactData defaults). */

export default async function Page() {
  const c = (await getSiteContent())?.contact || {};
  const office = {
    address: c.corporateOffice || c.address || contactDefaults.office,
    phone: c.phones?.[0] || c.phone || contactDefaults.phones[0],
    email: c.email || c.emails?.[0] || contactDefaults.email,
    hours: Array.isArray(c.hours) && c.hours.length ? c.hours : contactDefaults.hours,
  };
  return (
    <>
      <JsonLd data={[organizationSchema(), headOfficeSchema(office), breadcrumbSchema([["Contact Us", "/contact"]]), faqSchema(contactFaqs.items)]} />
      <ContactPage />
    </>
  );
}
