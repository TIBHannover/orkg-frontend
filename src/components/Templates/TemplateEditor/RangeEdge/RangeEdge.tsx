import { BaseEdge, EdgeLabelRenderer, type EdgeProps, getBezierPath } from '@xyflow/react';
import { FC } from 'react';

import type { RangeEdgeType } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';

/** A wire from a property port to the target class of a template; a loop when a template references itself. */
const selfLoopPath = (sourceX: number, sourceY: number, targetX: number, targetY: number) => {
    const radiusX = 60;
    const radiusY = Math.max(Math.abs(sourceY - targetY) / 2 + 40, 60);
    const midY = (sourceY + targetY) / 2;
    const path = `M ${sourceX} ${sourceY} C ${sourceX + radiusX} ${sourceY}, ${sourceX + radiusX} ${midY - radiusY}, ${(sourceX + targetX) / 2} ${midY - radiusY} C ${targetX - radiusX} ${midY - radiusY}, ${targetX - radiusX} ${targetY}, ${targetX} ${targetY}`;
    return [path, (sourceX + targetX) / 2, midY - radiusY] as const;
};

const RangeEdge: FC<EdgeProps<RangeEdgeType>> = ({
    source,
    target,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    data,
    markerEnd,
}) => {
    // the wire belongs to its property: it lights up with the row, whether the row or the wire was clicked
    const isHighlighted = useEditorSelector(
        ({ state }) =>
            state.ui.selection?.kind === 'property' &&
            state.ui.selection.templateId === data?.templateId &&
            state.ui.selection.key === data?.propertyKey,
    );
    const [path, labelX, labelY] =
        source === target
            ? selfLoopPath(sourceX, sourceY, targetX, targetY)
            : getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });

    return (
        <>
            {/* the stroke is inlined so the PNG export (html-to-image) picks it up */}
            <BaseEdge
                path={path}
                markerEnd={markerEnd}
                style={{ stroke: isHighlighted ? 'var(--accent)' : 'var(--color-secondary, #80869b)', strokeWidth: isHighlighted ? 3 : 2 }}
                interactionWidth={16}
            />
            {data?.classLabel && (
                <EdgeLabelRenderer>
                    <div
                        style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
                        data-highlighted={isHighlighted || undefined}
                        className={`nodrag nopan pointer-events-none absolute max-w-[160px] truncate rounded-full border px-2 py-0.5 text-[11px] leading-4 shadow-sm ${
                            isHighlighted ? 'border-accent bg-accent text-accent-foreground' : 'border-border bg-surface text-secondary-darker'
                        }`}
                        title={data.classLabel}
                    >
                        {data.classLabel}
                    </div>
                </EdgeLabelRenderer>
            )}
        </>
    );
};

export default RangeEdge;
