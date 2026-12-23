'use client';

import { Alert, Button, buttonVariants } from '@heroui/react';
import Link from 'next/link';
import { parseAsString, useQueryState } from 'nuqs';
import { FC, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';

import ExtractionNotice from '@/app/templates/new/ExtractionNotice/ExtractionNotice';
import NewTemplateEditor from '@/app/templates/new/NewTemplateEditor';
import useAuthentication from '@/components/hooks/useAuthentication';
import useMembership from '@/components/hooks/useMembership';
import EditorLoading from '@/components/Templates/TemplateEditor/EditorLoading/EditorLoading';
import { targetClassProblem } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import { createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import TemplateEditorPage from '@/components/Templates/TemplateEditor/TemplateEditorPage/TemplateEditorPage';
import type { ExtractionContext } from '@/components/Templates/TemplatesFromResource/helpers/types';
import useTemplateProposals, { type ExtractionSession } from '@/components/Templates/TemplatesFromResource/hooks/useTemplateProposals';
import NoProposalsAlert from '@/components/Templates/TemplatesFromResource/NoProposalsAlert/NoProposalsAlert';
import { ENTITIES } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { classesUrl, getClassById } from '@/services/backend/classes';

const SeededTemplateEditor: FC<{ targetClass: EntityRef | null; observatories: string[]; organizations: string[]; draftScope: string }> = ({
    targetClass,
    observatories,
    organizations,
    draftScope,
}) => {
    const [draft] = useState<TemplateDraft>(() =>
        createEmptyTemplateDraft({ label: targetClass?.label ?? '', targetClass, observatories, organizations }),
    );
    return <NewTemplateEditor drafts={[draft]} draftScope={draftScope} />;
};

/** A blank template, for the class of `?classID=` when given, attributed to the user's observatory and organization. */
const BlankTemplateEditor: FC<{ classId: string | null }> = ({ classId }) => {
    const { isCurationAllowed, user } = useAuthentication();
    const { observatoryId, organizationId, isLoading: isLoadingMembership } = useMembership();
    const { data: targetClass, isLoading: isLoadingClass } = useSWR(
        classId ? [classId, classesUrl, 'getClassById'] : null,
        ([id]) => getClassById(id),
        { shouldRetryOnError: false },
    );

    if (isLoadingMembership || isLoadingClass) {
        return <EditorLoading />;
    }
    // a class the user may not template (a datatype, or a system class for a non-curator) is left for the inspector to pick
    const usableClass = targetClass && !targetClassProblem(targetClass.id, isCurationAllowed) ? targetClass : null;
    return (
        <SeededTemplateEditor
            targetClass={usableClass ? { id: usableClass.id, label: usableClass.label, _class: ENTITIES.CLASS, uri: usableClass.uri } : null}
            observatories={observatoryId ? [observatoryId] : []}
            organizations={organizationId ? [organizationId] : []}
            // the root id is a fresh tmp- id on every mount, so the parked draft is keyed by the seeding class instead;
            // and by its author: a session that ends without the sign-out page must not hand the draft to the next user
            draftScope={`new:${user?.id ?? 'anonymous'}:${classId ?? 'blank'}`}
        />
    );
};

const LOADING_TEXT = {
    resource: 'Analysing the structure of this resource…',
    comparison: 'Analysing the properties of this comparison…',
} as const;

const ERROR_TITLE = {
    resource: 'The structure of this resource could not be loaded',
    comparison: 'The properties of this comparison could not be loaded',
} as const;

const BlankTemplateLink: FC = () => (
    <Link href={reverse(ROUTES.TEMPLATE_NEW)} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
        Start with a blank template
    </Link>
);

const ExtractFrom: FC<{ resourceId: string }> = ({ resourceId }) => {
    const { observatoryId, organizationId, isLoading: isLoadingMembership } = useMembership();
    const context = useMemo<ExtractionContext>(
        () => ({
            observatories: observatoryId ? [observatoryId] : [],
            organizations: organizationId ? [organizationId] : [],
        }),
        [observatoryId, organizationId],
    );
    const { kind, result, session, isLoading, error, reload } = useTemplateProposals({ resourceId, context });
    // the editor is seeded once: keep the session it was seeded from (made once the membership is known), so the described resources stay matched to its drafts
    const [prepared, setPrepared] = useState<ExtractionSession | null>(null);
    if (session && !isLoadingMembership && prepared === null) {
        setPrepared(session);
    }
    const noun = kind === 'comparison' ? 'comparison' : 'resource';

    if (isLoading || isLoadingMembership || (!result && !error) || (result && result.proposals.length > 0 && !prepared)) {
        return <EditorLoading>{kind ? LOADING_TEXT[kind] : 'Analysing…'}</EditorLoading>;
    }
    if (error || !result) {
        return (
            <ExtractionNotice
                actions={
                    <>
                        <Button size="sm" onPress={() => reload()}>
                            Try again
                        </Button>
                        <BlankTemplateLink />
                    </>
                }
            >
                <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>{ERROR_TITLE[kind ?? 'resource']}</Alert.Title>
                    </Alert.Content>
                </Alert>
            </ExtractionNotice>
        );
    }
    if (!prepared) {
        const sourceHref =
            kind === 'comparison' ? reverse(ROUTES.COMPARISON, { comparisonId: resourceId }) : reverse(ROUTES.RESOURCE, { id: resourceId });
        return (
            <ExtractionNotice
                actions={
                    <>
                        <Link href={sourceHref} className={buttonVariants({ size: 'sm' })}>
                            Back to the {noun}
                        </Link>
                        <BlankTemplateLink />
                    </>
                }
            >
                <NoProposalsAlert noun={noun} appliedTemplates={result.appliedTemplates} />
            </ExtractionNotice>
        );
    }
    return <NewTemplateEditor drafts={prepared.drafts} session={prepared} />;
};

const NewTemplatePage: FC = () => {
    const [extractFrom] = useQueryState('extractFrom', parseAsString);
    const [classId] = useQueryState('classID', parseAsString);
    const title = extractFrom ? 'Extract template' : 'New template';

    useEffect(() => {
        document.title = `${title} - ORKG`;
    }, [title]);

    return (
        <TemplateEditorPage>
            {extractFrom ? <ExtractFrom resourceId={extractFrom} /> : <BlankTemplateEditor key={classId ?? ''} classId={classId} />}
        </TemplateEditorPage>
    );
};

export default NewTemplatePage;
