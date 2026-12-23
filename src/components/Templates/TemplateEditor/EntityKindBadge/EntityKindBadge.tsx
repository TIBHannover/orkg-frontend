import { FC } from 'react';

import type { RangeBadge } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';

const KIND_META: Record<RangeBadge, { title: string; className: string }> = {
    L: { title: 'Literal', className: 'bg-secondary-darker text-white' },
    C: { title: 'Class', className: 'bg-accent text-accent-foreground' },
    R: { title: 'Resource', className: 'bg-foreground text-background' },
};

type EntityKindBadgeProps = {
    kind: RangeBadge;
};

/** The one-letter kind marker of a range: L literal datatype, C class, R any resource. */
const EntityKindBadge: FC<EntityKindBadgeProps> = ({ kind }) => {
    const { title, className: colours } = KIND_META[kind];
    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-full size-4 text-[9px] font-semibold leading-none ${colours}`}
            title={title}
            aria-label={title}
        >
            {kind}
        </span>
    );
};

export default EntityKindBadge;
