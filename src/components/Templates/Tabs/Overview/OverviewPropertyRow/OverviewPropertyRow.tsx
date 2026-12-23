import { FC, ReactNode } from 'react';

import summarizeValidationRules from '@/components/Templates/Tabs/Overview/helpers/validationRules';
import OverviewEntityLink from '@/components/Templates/Tabs/Overview/OverviewEntityLink/OverviewEntityLink';
import EntityKindBadge from '@/components/Templates/TemplateEditor/EntityKindBadge/EntityKindBadge';
import { formatCardinality } from '@/components/Templates/TemplateEditor/helpers/draftChanges';
import { getRangeBadge, rangeToRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import { ENTITIES } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type OverviewPropertyRowProps = {
    property: PropertyShapeDraft;
    /** The "Template" cell; the row has none without it. */
    template?: ReactNode;
};

const muted = <span className="text-muted">—</span>;

/** One property of the Overview table, read-only. */
const OverviewPropertyRow: FC<OverviewPropertyRowProps> = ({ property, template }) => {
    const { path } = property;
    const rangeRef = rangeToRef(property.range);
    const badge = getRangeBadge(property.range);
    const rules = summarizeValidationRules(property);

    return (
        <tr className="border-b border-border align-top last:border-b-0">
            <td className="py-2 pr-4 font-medium">
                {!path && <span className="italic text-muted">No property selected</span>}
                {path && (
                    <span className="inline-flex items-center gap-1.5">
                        <OverviewEntityLink entity={path} href={reverse(ROUTES.PROPERTY, { id: path.id })} tooltipClass={ENTITIES.PREDICATE} />
                        <PendingMarker entity={path} className="text-muted" />
                    </span>
                )}
            </td>
            <td className="py-2 pr-4">
                {rangeRef ? (
                    <span className="inline-flex items-center gap-1.5">
                        {badge && <EntityKindBadge kind={badge} />}
                        <OverviewEntityLink
                            entity={rangeRef}
                            href={property.range.kind === 'class' ? reverse(ROUTES.CLASS, { id: rangeRef.id }) : null}
                            tooltipClass={ENTITIES.CLASS}
                        />
                        <PendingMarker entity={rangeRef} className="text-muted" />
                    </span>
                ) : (
                    <span className="italic text-muted">No type</span>
                )}
            </td>
            <td className="py-2 pr-4 font-mono text-xs whitespace-nowrap" title="Cardinality">
                {formatCardinality(property.minCount, property.maxCount)}
            </td>
            <td className="py-2 pr-4 break-all">{rules ?? muted}</td>
            {template !== undefined && <td className="py-2 pr-4">{template}</td>}
            <td className="py-2 text-muted">{property.description || '—'}</td>
        </tr>
    );
};

export default OverviewPropertyRow;
