import { FC } from 'react';

import { isPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';

type PendingMarkerProps = {
    entity: EntityRef | null | undefined;
    className?: string;
};

/** A quiet "new" next to a class or property that is only created on Save; nothing for an existing one. */
const PendingMarker: FC<PendingMarkerProps> = ({ entity, className = '' }) => {
    if (!isPendingRef(entity)) {
        return null;
    }
    const noun = entity.pending.kind === 'class' ? 'class' : 'property';
    return (
        <span
            className={`inline-flex shrink-0 items-center rounded border border-current px-1 text-[10px] font-normal italic leading-3.5 opacity-70 ${className}`}
            title={`New ${noun}: created when you save`}
            data-testid="pending-marker"
        >
            new
        </span>
    );
};

export default PendingMarker;
