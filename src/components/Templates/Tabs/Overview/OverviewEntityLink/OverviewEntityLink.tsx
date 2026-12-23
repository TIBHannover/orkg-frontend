import Link from 'next/link';
import { FC } from 'react';

import DescriptionTooltip from '@/components/DescriptionTooltip/DescriptionTooltip';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import type { EntityType } from '@/services/backend/types';

type OverviewEntityLinkProps = {
    entity: EntityRef | null | undefined;
    /** The entity's page; entities without one (a datatype, a draft not saved yet) show their plain label. */
    href?: string | null;
    /** What the description tooltip fetches: class, predicate or resource. */
    tooltipClass: EntityType;
};

/**
 * An entity of the Overview with its description on hover, like everywhere else in the app: a link
 * to the entity's page inside the tooltip, or its plain label for entities without a page (a
 * datatype). An entity that only exists in the draft (a class or a predicate created in the
 * editor, not saved yet) stays a plain label: there is no statement to fetch a description from.
 */
const OverviewEntityLink: FC<OverviewEntityLinkProps> = ({ entity, href, tooltipClass }) => {
    if (!entity?.label) {
        return null;
    }
    if (isTemporaryId(entity.id)) {
        return <span>{entity.label}</span>;
    }
    return (
        <DescriptionTooltip id={entity.id} _class={tooltipClass}>
            {href ? <Link href={href}>{entity.label}</Link> : <span>{entity.label}</span>}
        </DescriptionTooltip>
    );
};

export default OverviewEntityLink;
