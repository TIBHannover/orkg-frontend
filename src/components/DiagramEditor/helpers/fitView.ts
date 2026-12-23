import type { FitViewOptions } from '@xyflow/react';

/**
 * How the whole diagram is fitted into the canvas: on load and from the menu. React Flow reads a
 * unitless padding as pixels, and without `maxZoom` a small diagram is blown up to the flow's maximum.
 */
const FIT_VIEW_OPTIONS: FitViewOptions = { padding: '10%', maxZoom: 1 };

export default FIT_VIEW_OPTIONS;
