"use client";

import { useEffect, useRef } from 'react';
import { trackViewItem, type TrackItem } from '@/lib/marketing';

/**
 * A product page was opened: sends ViewContent / view_item once per product while the page
 * stays open (changing a size or a quantity does not send it again). The price is the one
 * shown when the page opened. Pass null until the product has loaded.
 */
export function useTrackViewItem(item: TrackItem | null) {
    const sent = useRef('');
    const id = item?.id || '';
    useEffect(() => {
        if (!item || !id || sent.current === id) return;
        sent.current = id;
        trackViewItem(item);
        // Only a new product sends again; the rest of the item may change with the options.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);
}
