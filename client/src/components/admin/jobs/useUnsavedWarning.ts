"use client";

import { useEffect, useRef } from 'react';

const ASK = 'You have unsaved changes. Leave without saving?';

/**
 * Asks before unsaved work is lost: closing or reloading the tab, any link on the page
 * (menu, tabs, breadcrumb) and the browser's Back button.
 */
export function useUnsavedWarning(dirty: boolean) {
    const ref = useRef(dirty);
    useEffect(() => { ref.current = dirty; }, [dirty]);
    useEffect(() => {
        let returning = false;
        const onUnload = (e: BeforeUnloadEvent) => { if (ref.current) { e.preventDefault(); e.returnValue = ''; } };
        const onClick = (e: MouseEvent) => {
            if (!ref.current || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
            const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
            if (!a || a.target === '_blank' || a.hasAttribute('download') || a.origin !== window.location.origin) return;
            if (a.pathname === window.location.pathname) return;
            if (window.confirm(ASK)) ref.current = false;
            else { e.preventDefault(); e.stopPropagation(); }
        };
        // Runs before Next's own listener; "stay" steps forward again without changing the page.
        const onPop = (e: PopStateEvent) => {
            if (returning) { returning = false; e.stopImmediatePropagation(); return; }
            if (!ref.current) return;
            if (window.confirm(ASK)) { ref.current = false; return; }
            e.stopImmediatePropagation();
            returning = true;
            window.history.go(1);
        };
        window.addEventListener('beforeunload', onUnload);
        document.addEventListener('click', onClick, true);
        window.addEventListener('popstate', onPop, true);
        return () => {
            window.removeEventListener('beforeunload', onUnload);
            document.removeEventListener('click', onClick, true);
            window.removeEventListener('popstate', onPop, true);
        };
    }, []);
}
