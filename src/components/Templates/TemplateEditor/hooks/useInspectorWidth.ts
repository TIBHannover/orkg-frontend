import { useSyncExternalStore } from 'react';

import { TEMPLATE_EDITOR_INSPECTOR_WIDTH_KEY } from '@/constants/localStorageKeys';

export const INSPECTOR_MIN_WIDTH = 320;
export const INSPECTOR_MAX_WIDTH = 640;
export const INSPECTOR_DEFAULT_WIDTH = 400;

export const clampInspectorWidth = (width: number) => Math.min(INSPECTOR_MAX_WIDTH, Math.max(INSPECTOR_MIN_WIDTH, Math.round(width)));

const listeners = new Set<() => void>();
/** The width while the browser refuses to store it (private mode, full quota), so resizing still works. */
let unstoredWidth: number | null = null;

const readWidth = (): number => {
    if (unstoredWidth !== null) {
        return unstoredWidth;
    }
    try {
        const stored = Number(window.localStorage.getItem(TEMPLATE_EDITOR_INSPECTOR_WIDTH_KEY));
        return Number.isFinite(stored) && stored > 0 ? clampInspectorWidth(stored) : INSPECTOR_DEFAULT_WIDTH;
    } catch {
        return INSPECTOR_DEFAULT_WIDTH;
    }
};

const writeWidth = (width: number) => {
    try {
        window.localStorage.setItem(TEMPLATE_EDITOR_INSPECTOR_WIDTH_KEY, String(width));
        unstoredWidth = null;
    } catch {
        unstoredWidth = width;
    }
    listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
};

const serverWidth = () => INSPECTOR_DEFAULT_WIDTH;

const setWidth = (next: number) => writeWidth(clampInspectorWidth(next));
const resetWidth = () => writeWidth(INSPECTOR_DEFAULT_WIDTH);

/**
 * The width of the inspector panel, remembered per browser; a stored value outside the limits is
 * brought back inside them. Read through `useSyncExternalStore`: the server renders the default
 * width, and a width read from localStorage during hydration would not match it.
 */
const useInspectorWidth = () => {
    const width = useSyncExternalStore(subscribe, readWidth, serverWidth);
    return { width, setWidth, resetWidth };
};

export default useInspectorWidth;
