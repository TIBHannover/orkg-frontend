import { Chip } from '@heroui/react';
import { FC, ReactNode } from 'react';

import OverviewEntityLink from '@/components/Templates/Tabs/Overview/OverviewEntityLink/OverviewEntityLink';
import FormattedLabelPreview from '@/components/Templates/TemplateEditor/FormattedLabelEditor/FormattedLabelPreview';
import type { EntityRef, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import { ENTITIES } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { reverseWithSlug } from '@/utilsTyped';

type ShapeSummaryProps = {
    draft: TemplateDraft;
};

const relationChips = (items: EntityRef[], route: string, idParam: string) => (
    <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
            <Chip key={item.id} size="sm" variant="soft">
                <OverviewEntityLink
                    entity={item}
                    href={reverseWithSlug(route, { [idParam]: item.id, slug: item.label })}
                    tooltipClass={ENTITIES.RESOURCE}
                />
            </Chip>
        ))}
    </div>
);

/** What a shape says about the template as a whole; only the fields the file fills are listed. */
const ShapeSummary: FC<ShapeSummaryProps> = ({ draft }) => {
    const { targetClass, relations, properties } = draft;
    const rows: { term: string; content: ReactNode }[] = [
        {
            term: 'Target class',
            content: (
                <span className="inline-flex flex-wrap items-center gap-2">
                    <OverviewEntityLink
                        entity={targetClass}
                        href={targetClass ? reverse(ROUTES.CLASS, { id: targetClass.id }) : null}
                        tooltipClass={ENTITIES.CLASS}
                    />
                    <PendingMarker entity={targetClass} className="text-muted" />
                </span>
            ),
        },
        { term: 'Strict', content: draft.isClosed ? 'Yes: users cannot add properties beyond the ones defined here' : 'No' },
        ...(draft.description ? [{ term: 'Description', content: draft.description }] : []),
        ...(relations.researchFields.length > 0
            ? [{ term: 'Research fields', content: relationChips(relations.researchFields, ROUTES.RESEARCH_FIELD, 'researchFieldId') }]
            : []),
        ...(relations.researchProblems.length > 0
            ? [{ term: 'Research problems', content: relationChips(relations.researchProblems, ROUTES.RESEARCH_PROBLEM, 'researchProblemId') }]
            : []),
        ...(draft.formattedLabel
            ? [{ term: 'Formatted label', content: <FormattedLabelPreview format={draft.formattedLabel} properties={properties} /> }]
            : []),
    ];

    return (
        <dl className="m-0 flex flex-col gap-3">
            {rows.map(({ term, content }) => (
                <div key={term} className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4">
                    <dt className="text-sm font-semibold text-muted">{term}</dt>
                    <dd className="m-0 min-w-0 break-words">{content}</dd>
                </div>
            ))}
        </dl>
    );
};

export default ShapeSummary;
