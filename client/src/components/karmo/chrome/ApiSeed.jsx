"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { useAppDispatch, useAppSelector } from "@/redux";
import { siteContentApi } from "@/redux/api/siteContentApi";
import { counterApi } from "@/redux/api/counterApi";

/**
 * Hands the browser what the server already read, so a page does not open a second connection to the API
 * for it while it loads.
 *
 * Every page asks for the site content (the chat button, the logo) and the home page for its counters.
 * The API lives at another address: that first question cost a phone a new connection, about 0.6 s, while
 * the page was still loading. The layout and the home page now read both on the server (kept a minute)
 * and pass them here; this puts them where `useGetSiteContentQuery` and `useGetCountersQuery` look,
 * before either asks. With nothing passed (the API was out of reach) the browser asks, as before.
 *
 * A page can be up to a minute old, and older on a quiet page. So the first time the visitor moves on
 * to another page the site content is read once more, quietly: the cart and checkout never show
 * payment numbers from an old page.
 */
export default function ApiSeed({ siteContent = null, counters = null }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const landedOn = useRef(pathname);
  const seeded = useRef(false);
  /* Nothing is put over an answer the browser already has (it came to this page from another one). */
  const haveSite = useAppSelector((s) => siteContentApi.endpoints.getSiteContent.select({})(s).status !== "uninitialized");
  const haveCounters = useAppSelector((s) => counterApi.endpoints.getCounters.select()(s).status !== "uninitialized");

  /* A layout effect: it runs before the effects in which the queries start their request. */
  useLayoutEffect(() => {
    if (siteContent && !haveSite) {
      seeded.current = true;
      dispatch(siteContentApi.util.upsertQueryData("getSiteContent", {}, { success: true, data: siteContent }));
    }
    if (Array.isArray(counters) && !haveCounters) {
      dispatch(counterApi.util.upsertQueryData("getCounters", undefined, counters));
    }
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!seeded.current || pathname === landedOn.current) return;
    seeded.current = false;
    dispatch(siteContentApi.endpoints.getSiteContent.initiate({}, { subscribe: false, forceRefetch: true }));
  }, [pathname, dispatch]);

  return null;
}
