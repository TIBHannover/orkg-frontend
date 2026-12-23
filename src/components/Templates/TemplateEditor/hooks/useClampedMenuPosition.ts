import { RefObject, useLayoutEffect, useState } from 'react';

const MARGIN = 8;
const MIN_HEIGHT = 120;

export type ClampedMenuPosition = {
    left: number;
    top: number;
    /** The height the canvas leaves for the menu; a menu taller than that scrolls instead of overflowing. */
    maxHeight?: number;
};

/**
 * Keeps a menu that is absolutely positioned inside the canvas container (its `offsetParent`) fully
 * visible: the menu opens at the requested point but is shifted up or left when it would run past
 * the container's edge, and never grows taller than the container (the menu's scroll region takes
 * over). The measure is repeated when the menu or the container changes size (a lookup that
 * resolves, the fullscreen switch). The cap is always applied: deriving it from the menu's own
 * height would make the capped menu look small enough to drop the cap again, and so on.
 */
const useClampedMenuPosition = (ref: RefObject<HTMLElement | null>, x: number, y: number): ClampedMenuPosition => {
    const [position, setPosition] = useState<ClampedMenuPosition>({ left: Math.max(x, 0), top: Math.max(y, 0) });

    useLayoutEffect(() => {
        const element = ref.current;
        const container = element?.offsetParent as HTMLElement | null;
        if (!element || !container) {
            return undefined;
        }
        const measure = () => {
            const available = Math.max(container.clientHeight - 2 * MARGIN, MIN_HEIGHT);
            const height = Math.min(element.offsetHeight, available);
            const width = element.offsetWidth;
            setPosition({
                left: Math.max(Math.min(x, container.clientWidth - width - MARGIN), MARGIN),
                top: Math.max(Math.min(y, container.clientHeight - height - MARGIN), MARGIN),
                maxHeight: available,
            });
        };
        measure();
        if (typeof ResizeObserver === 'undefined') {
            return undefined;
        }
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        observer.observe(container);
        return () => observer.disconnect();
    }, [ref, x, y]);

    return position;
};

export default useClampedMenuPosition;
