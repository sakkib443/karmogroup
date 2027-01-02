'use client';
import { useEffect, useState } from 'react';

/** Nothing to drag from: the press is for the control itself. */
const CONTROL = 'a, button, input, select, textarea, label, summary, [role="button"], [role="menu"], [role="menuitem"], [role="option"], [role="listbox"], [contenteditable="true"]';

/**
 * Press and drag anywhere on a wide box to move it left or right, as well as with its scroll bar
 * (owner, 2 Jan 2027: the orders list). Mouse only — touch already swipes. A press on a button,
 * link, field or menu works as before; after a real drag, the click that follows is swallowed so
 * nothing opens by mistake. Give the returned function to the box as its `ref`.
 */
export function useDragScroll<T extends HTMLElement>() {
    const [el, setEl] = useState<T | null>(null);

    useEffect(() => {
        if (!el) return;
        let down = false;
        let moved = false;
        let startX = 0;
        let startLeft = 0;

        const onDown = (e: PointerEvent) => {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            if ((e.target as Element)?.closest?.(CONTROL)) return;
            if (el.scrollWidth <= el.clientWidth) return;
            down = true;
            moved = false;
            startX = e.clientX;
            startLeft = el.scrollLeft;
        };
        const onMove = (e: PointerEvent) => {
            if (!down) return;
            const dx = e.clientX - startX;
            if (!moved && Math.abs(dx) < 6) return;   // a small wobble is still a click
            if (!moved) {
                moved = true;
                el.style.cursor = 'grabbing';
                el.style.userSelect = 'none';
                window.getSelection()?.removeAllRanges();
            }
            el.scrollLeft = startLeft - dx;
            e.preventDefault();
        };
        const onUp = () => {
            if (!down) return;
            down = false;
            el.style.cursor = '';
            el.style.userSelect = '';
        };
        // After a drag, the click it ends with must not tick a box or open an order.
        const onClick = (e: MouseEvent) => {
            if (!moved) return;
            moved = false;
            e.stopPropagation();
            e.preventDefault();
        };

        el.addEventListener('pointerdown', onDown);
        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        el.addEventListener('click', onClick, true);
        return () => {
            el.removeEventListener('pointerdown', onDown);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            el.removeEventListener('click', onClick, true);
        };
    }, [el]);

    return setEl;
}
