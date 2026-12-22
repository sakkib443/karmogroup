"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const FloatingContact = dynamic(() => import("@/components/shared/FloatingContact"), { ssr: false });

/** True once the page itself has loaded: the chat button has no part in the first paint. */
function usePageLoaded() {
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
        const go = () => setLoaded(true);
        if (document.readyState === "complete") {
            const t = setTimeout(go, 0);
            return () => clearTimeout(t);
        }
        window.addEventListener("load", go, { once: true });
        return () => window.removeEventListener("load", go);
    }, []);
    return loaded;
}

export function FloatingContactAfterLoad() {
    return usePageLoaded() ? <FloatingContact /> : null;
}
