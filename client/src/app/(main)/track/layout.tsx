import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

/* The page itself is a client component, so its title and address for Google live here. */
export const metadata: Metadata = pageMetadata({
  title: "Track Your Order",
  description: "Check where your Karmo order is. Enter your order ID to see its status, from confirmation to delivery anywhere in Bangladesh.",
  path: "/track",
});

export default function TrackLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
