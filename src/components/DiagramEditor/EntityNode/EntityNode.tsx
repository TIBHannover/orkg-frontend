import { cn } from '@heroui/react';
import { Handle, type NodeProps, Position } from '@xyflow/react';
import Link from 'next/link';
import { FC, memo } from 'react';
import useSWR from 'swr';

import type { EntityNodeType } from '@/components/DiagramEditor/helpers/types';
import useDiagramEditor from '@/components/DiagramEditor/hooks/useDiagramEditor';
import { CLASSES, ENTITIES, PREDICATES } from '@/constants/graphSettings';
import { getStatements, statementsUrl } from '@/services/backend/statements';
import { getResourceLink } from '@/utils';

/** A node of the diagram: an ORKG resource, linked to its page, or a text the user typed. */
const EntityNode: FC<NodeProps<EntityNodeType>> = ({ data, selected }) => {
    const { isEditing } = useDiagramEditor();

    // a contribution is only meaningful together with its paper: the paper title is shown in front of it
    const isContribution = data.linked && !!data.classes?.includes(CLASSES.CONTRIBUTION);
    const { data: paperStatements } = useSWR(
        isContribution
            ? [{ objectId: data.id, predicateId: PREDICATES.HAS_CONTRIBUTION, subjectClasses: [CLASSES.PAPER] }, statementsUrl, 'getStatements']
            : null,
        ([params]) => getStatements(params),
        { shouldRetryOnError: false },
    );
    const paperTitle = paperStatements?.[0]?.subject.label;
    const label = `${paperTitle ? `${paperTitle} - ` : ''}${data.label}`;

    return (
        <div
            className={cn(
                'min-w-[150px] max-w-[260px] rounded-md border bg-surface px-3 py-2 text-center text-sm break-words shadow-sm',
                selected ? 'border-accent ring-1 ring-accent' : 'border-secondary',
            )}
        >
            <Handle type="target" position={Position.Top} />
            {data.linked ? (
                // while editing the page stays open: following the link would drop the changes
                <Link href={getResourceLink(data.classes?.[0] ?? ENTITIES.RESOURCE, data.id)} target={isEditing ? '_blank' : undefined}>
                    {label}
                </Link>
            ) : (
                label || <em className="text-muted">No label</em>
            )}
            <Handle type="source" position={Position.Bottom} />
        </div>
    );
};

export default memo(EntityNode);
