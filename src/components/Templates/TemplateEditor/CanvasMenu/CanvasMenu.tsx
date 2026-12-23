import { cn } from '@heroui/react';
import { FC, ReactNode, useRef } from 'react';
import { useClickAway, useKey } from 'react-use';

import useClampedMenuPosition from '@/components/Templates/TemplateEditor/hooks/useClampedMenuPosition';

type CanvasMenuProps = {
    /** Where the menu opens: px inside the canvas container. */
    x: number;
    y: number;
    heading: ReactNode;
    onClose: () => void;
    className?: string;
    children: ReactNode;
};

// hoisted: the list is a dependency of useClickAway's effect
const POINTER_DOWN = ['pointerdown'];

/**
 * The frame of the menus the canvas positions at a pointer position. It opens at the requested
 * point but stays inside the canvas container, is capped at the container's height with the
 * children as the scroll region, and closes on a click elsewhere or Escape. `nowheel` keeps
 * scrolling the list from zooming the canvas.
 */
const CanvasMenu: FC<CanvasMenuProps> = ({ x, y, heading, onClose, className, children }) => {
    const ref = useRef<HTMLDivElement>(null);
    const { left, top, maxHeight } = useClampedMenuPosition(ref, x, y);

    useClickAway(ref, onClose, POINTER_DOWN);
    useKey(
        'Escape',
        (event) => {
            // consumed here (on document) so the editor shortcuts (on window) neither deselect nor close the diagram
            event.preventDefault();
            onClose();
        },
        { event: 'keydown', target: document },
        [onClose],
    );

    return (
        <div
            ref={ref}
            className={cn('nowheel absolute z-20 flex flex-col overflow-hidden rounded-lg border border-border bg-surface p-1 shadow-lg', className)}
            style={{ left, top, maxHeight }}
            role="presentation"
            onPointerDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
        >
            <div className="shrink-0 truncate px-2 py-1 text-xs text-muted">{heading}</div>
            {/* the scroll region: the flex child that shrinks when the menu is capped */}
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
    );
};

export default CanvasMenu;
