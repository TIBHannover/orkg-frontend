import { BaseEdge, EdgeLabelRenderer, type EdgeProps, getSmoothStepPath } from '@xyflow/react';
import { FC, memo } from 'react';

import DescriptionTooltip from '@/components/DescriptionTooltip/DescriptionTooltip';
import type { DiagramEdge } from '@/components/DiagramEditor/helpers/types';
import { ENTITIES } from '@/constants/graphSettings';

/** A connection between two nodes. Its label, if it has one, is an ORKG entity (with its description on hover) or free text. */
const EntityEdge: FC<EdgeProps<DiagramEdge>> = ({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    data,
    markerEnd,
    style,
    interactionWidth,
}) => {
    const [path, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });

    return (
        <>
            <BaseEdge path={path} markerEnd={markerEnd} style={style} interactionWidth={interactionWidth} />
            {data?.label && (
                <EdgeLabelRenderer>
                    <div
                        style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
                        className="nodrag nopan pointer-events-auto absolute max-w-[200px] truncate rounded-full border border-border bg-surface px-2 py-0.5 text-xs shadow-sm"
                    >
                        {data.linked ? (
                            <DescriptionTooltip _class={data._class ?? ENTITIES.PREDICATE} id={data.id} classes={data.classes}>
                                {data.label}
                            </DescriptionTooltip>
                        ) : (
                            data.label
                        )}
                    </div>
                </EdgeLabelRenderer>
            )}
        </>
    );
};

export default memo(EntityEdge);
