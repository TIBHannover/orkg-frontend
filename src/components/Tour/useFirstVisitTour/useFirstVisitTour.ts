import { useCallback, useState } from 'react';

type UseFirstVisitTour = {
    /** Whether the tour should run now: on the first visit, or after `start`. */
    run: boolean;
    /** Opens the tour again after it was seen. */
    start: () => void;
    /** Marks the tour as seen and stops it. */
    stop: () => void;
};

const hasSeenBefore = (seenKey: string, hasSeen?: () => boolean): boolean => {
    if (typeof window === 'undefined') {
        // the server never starts a tour: whether it was seen is only known on the client
        return true;
    }
    try {
        return window.localStorage.getItem(seenKey) !== null || (hasSeen?.() ?? false);
    } catch {
        // localStorage unavailable (private mode): rather start again than surprise no one
        return false;
    }
};

/**
 * A tour that shows itself once on the first visit and can be reopened at any time. Whether it
 * was already seen lives in localStorage under `seenKey` (plus `hasSeen`, e.g. the cookie of the
 * old home-tour hint, so returning visitors are not surprised by an auto-starting tour).
 */
const useFirstVisitTour = (seenKey: string, hasSeen?: () => boolean): UseFirstVisitTour => {
    const [run, setRun] = useState(() => !hasSeenBefore(seenKey, hasSeen));

    const stop = useCallback(() => {
        setRun(false);
        try {
            window.localStorage.setItem(seenKey, 'true');
        } catch {
            // private mode: the tour just starts again on the next visit
        }
    }, [seenKey]);

    const start = useCallback(() => setRun(true), []);

    return { run, start, stop };
};

export default useFirstVisitTour;
