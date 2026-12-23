import { FC, KeyboardEvent, PointerEvent, RefObject, useRef } from 'react';

import { clampInspectorWidth, INSPECTOR_MAX_WIDTH, INSPECTOR_MIN_WIDTH } from '@/components/Templates/TemplateEditor/hooks/useInspectorWidth';

const KEYBOARD_STEP = 16;

type InspectorResizeHandleProps = {
    /** The panel whose width the handle changes. */
    panelRef: RefObject<HTMLElement | null>;
    width: number;
    /** Called with the final width once a drag ends, and on every keyboard step. */
    onResize: (width: number) => void;
    onReset: () => void;
};

/** The left edge of the inspector: drag it, or focus it and use the arrow keys, to resize the panel; a double click resets it. */
const InspectorResizeHandle: FC<InspectorResizeHandleProps> = ({ panelRef, width, onResize, onReset }) => {
    const drag = useRef<{ startX: number; startWidth: number; width: number } | null>(null);

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) {
            return;
        }
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { startX: event.clientX, startWidth: width, width };
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!drag.current || !panelRef.current) {
            return;
        }
        // the panel sits on the right: dragging its left edge to the left widens it
        drag.current.width = clampInspectorWidth(drag.current.startWidth + drag.current.startX - event.clientX);
        // written straight to the element, so the canvas next to it is not re-rendered on every move
        panelRef.current.style.setProperty('width', `${drag.current.width}px`);
    };

    const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
        if (!drag.current) {
            return;
        }
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        const finalWidth = drag.current.width;
        drag.current = null;
        onResize(finalWidth);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            onResize(width + (event.key === 'ArrowLeft' ? KEYBOARD_STEP : -KEYBOARD_STEP));
        }
    };

    return (
        <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize inspector"
            aria-valuenow={width}
            aria-valuemin={INSPECTOR_MIN_WIDTH}
            aria-valuemax={INSPECTOR_MAX_WIDTH}
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a focusable separator is the ARIA window splitter widget
            tabIndex={0}
            title="Drag to resize, double-click to reset"
            className="absolute inset-y-0 left-0 z-10 w-1.5 -translate-x-1/2 cursor-col-resize touch-none select-none outline-none transition-colors hover:bg-accent/40 focus-visible:bg-accent/60 active:bg-accent/60"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onDoubleClick={onReset}
            onKeyDown={handleKeyDown}
        />
    );
};

export default InspectorResizeHandle;
