import { faPlus, faShapes } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Chip } from '@heroui/react';
import { FC, ReactNode } from 'react';

import RequireAuthentication from '@/components/RequireAuthentication/RequireAuthentication';
import { templateEditorHref } from '@/components/Templates/helpers/templateTabs';
import OverviewEntityLink from '@/components/Templates/Tabs/Overview/OverviewEntityLink/OverviewEntityLink';
import OverviewLinkedTemplate from '@/components/Templates/Tabs/Overview/OverviewLinkedTemplate/OverviewLinkedTemplate';
import OverviewPropertyTable from '@/components/Templates/Tabs/Overview/OverviewPropertyTable/OverviewPropertyTable';
import FormattedLabelPreview from '@/components/Templates/TemplateEditor/FormattedLabelEditor/FormattedLabelPreview';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import { ENTITIES } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { reverseWithSlug } from '@/utilsTyped';

const none = (text: string) => <span className="italic text-muted">{text}</span>;

const relationChips = (items: EntityRef[], route: string, idParam: string) =>
    items.length > 0 ? (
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
    ) : (
        none('None')
    );

/** What the opened template describes, read-only: editing happens on the template editor page. */
const Overview: FC = () => {
    const { draft, templateId, isLocked } = useTemplateDraft();

    if (!draft) {
        return null;
    }

    const { targetClass, relations, properties } = draft;

    const summary: { term: string; content: ReactNode }[] = [
        {
            term: 'Target class',
            content: (
                <span className="inline-flex flex-wrap items-center gap-2">
                    {!targetClass && none('No target class')}
                    {targetClass && (
                        <OverviewEntityLink entity={targetClass} href={reverse(ROUTES.CLASS, { id: targetClass.id })} tooltipClass={ENTITIES.CLASS} />
                    )}
                    <PendingMarker entity={targetClass} className="text-muted" />
                </span>
            ),
        },
        {
            term: 'Strict',
            content: (
                <span className="inline-flex flex-wrap items-center gap-2">
                    <Chip size="sm" variant="soft" color={draft.isClosed ? 'accent' : 'default'}>
                        {draft.isClosed ? 'Yes' : 'No'}
                    </Chip>
                    <span className="text-sm text-muted">
                        {draft.isClosed ? 'Users cannot add properties beyond the ones defined here' : 'Users can add additional properties'}
                    </span>
                </span>
            ),
        },
        { term: 'Description', content: draft.description || none('No description') },
        { term: 'Research fields', content: relationChips(relations.researchFields, ROUTES.RESEARCH_FIELD, 'researchFieldId') },
        { term: 'Research problems', content: relationChips(relations.researchProblems, ROUTES.RESEARCH_PROBLEM, 'researchProblemId') },
        ...(draft.formattedLabel.trim()
            ? [
                  {
                      term: 'Formatted label',
                      content: <FormattedLabelPreview format={draft.formattedLabel} properties={properties} withTooltips />,
                  },
              ]
            : []),
    ];

    return (
        <div className="flex flex-col gap-8">
            <dl className="m-0 flex flex-col gap-3">
                {summary.map(({ term, content }) => (
                    <div key={term} className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4">
                        <dt className="text-sm font-semibold text-muted">{term}</dt>
                        <dd className="m-0 min-w-0 break-words">{content}</dd>
                    </div>
                ))}
            </dl>

            <section>
                <h3 className="mb-3 text-base font-semibold">
                    Properties <span className="font-normal text-muted">({properties.length})</span>
                </h3>
                {properties.length > 0 ? (
                    <OverviewPropertyTable
                        properties={properties}
                        renderTemplate={(property) => <OverviewLinkedTemplate templateId={templateId} property={property} />}
                    />
                ) : (
                    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-separator px-4 py-10 text-center">
                        <FontAwesomeIcon icon={faShapes} className="text-3xl text-muted" />
                        <span className="font-medium">No properties yet</span>
                        <span className="text-sm text-muted">
                            Properties define which data this template describes. They are added in the template editor.
                        </span>
                        {!isLocked && (
                            <RequireAuthentication
                                component={Button}
                                size="sm"
                                className="button--orkg-secondary mt-2"
                                href={templateEditorHref(templateId)}
                            >
                                <FontAwesomeIcon icon={faPlus} /> Add properties
                            </RequireAuthentication>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
};

export default Overview;
