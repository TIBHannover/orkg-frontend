import type { MouseEvent } from 'react';

/**
 * A click on the element's own background: neither on a control (`.nodrag`, which every button,
 * picker and handle on a node carries) nor from content portaled outside the element (a picker
 * menu, a popover), whose clicks bubble through React without being inside it.
 */
const isBackgroundClick = (event: MouseEvent<Element>): boolean => {
    const target = event.target as HTMLElement;
    return event.currentTarget.contains(target) && !target.closest('.nodrag');
};

export default isBackgroundClick;
