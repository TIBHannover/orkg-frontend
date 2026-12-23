import { useMemo, useState } from 'react';
import useSWR from 'swr';

import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import {
    comparisonApplyLabel,
    type ComparisonExtractionMaps,
    comparisonToProposalSource,
    expandResourcesByDraftId,
    isComparisonClass,
} from '@/components/Templates/TemplatesFromResource/helpers/comparisonToExtractionInput';
import { DEFAULT_MAX_DEPTH, extractTemplateProposals } from '@/components/Templates/TemplatesFromResource/helpers/extractTemplateProposals';
import { prepareExtractedSession } from '@/components/Templates/TemplatesFromResource/helpers/proposalsToDrafts';
import type { DescribedResource, ExtractionContext, ExtractionResult } from '@/components/Templates/TemplatesFromResource/helpers/types';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';
import { getClassById } from '@/services/backend/classes';
import { getComparison, getComparisonContents } from '@/services/backend/comparisons';
import { getResource } from '@/services/backend/resources';
import { getStatementsBundleBySubject, statementsUrl } from '@/services/backend/statements';
import { getTemplates } from '@/services/backend/templates';
import type { Statement, Template } from '@/services/backend/types';
import { guid } from '@/utils';

export type ProposalSource = {
    root: DescribedResource;
    statements: Statement[];
    templatesByClass: Record<string, Template | undefined>;
    classLabels: Record<string, string>;
};

export type ExtractionSession = {
    drafts: TemplateDraft[];
    resourcesByDraftId: Record<string, DescribedResource[]>;
    source: DescribedResource;
    /** Set for a comparison, whose checkbox names the sources rather than one resource. */
    applyLabel?: string;
};

type ClassContext = Pick<ProposalSource, 'templatesByClass' | 'classLabels'>;

/**
 * The template of every class, and the labels of those classes. "Resource" has no class record.
 * A template lookup that fails rejects: read as "no template", it would make the analysis propose a
 * second template for a class that has one. A label that cannot be loaded only falls back to the class id.
 */
export const loadClassContext = async (classIds: string[]): Promise<ClassContext> => {
    const [templates, classes] = await Promise.all([
        Promise.all(classIds.map((classId) => getTemplates({ targetClass: classId, size: 1 }).then((page) => page.content[0]))),
        Promise.all(classIds.filter((classId) => classId !== CLASSES.RESOURCE).map((classId) => getClassById(classId).catch(() => null))),
    ]);
    return {
        templatesByClass: Object.fromEntries(classIds.map((classId, index) => [classId, templates[index]])),
        classLabels: Object.fromEntries(classes.flatMap((item) => (item ? [[item.id, item.label]] : []))),
    };
};

/** Every class met in the subgraph, plus "Resource", whose template applies to every resource. */
const collectClassIds = (root: DescribedResource, statements: Statement[]): string[] => {
    const ids = new Set<string>([CLASSES.RESOURCE, ...root.classes]);
    statements.forEach((statement) =>
        [statement.subject, statement.object].forEach((thing) => {
            if ('classes' in thing) {
                thing.classes?.forEach((classId) => ids.add(classId));
            }
        }),
    );
    return [...ids];
};

type ResourceExtractionSource = { kind: 'resource' } & ProposalSource;

type ComparisonExtractionSource = {
    kind: 'comparison';
    label: string;
    researchFields: ExtractionContext['researchFields'];
    maxDepth: number;
} & ProposalSource &
    ComparisonExtractionMaps;

export type ExtractionSource = ResourceExtractionSource | ComparisonExtractionSource;

/**
 * Loads what the extraction works on. A comparison (told by its classes) is read from its table;
 * anything else from its subgraph. The resource is fetched first, so the subgraph waits for it.
 * This is the part a backend endpoint would replace: it would take the id and answer with an
 * `ExtractionResult`, and only this hook's fetcher would change.
 */
export const loadExtractionSource = async ({ id, maxDepth }: { id: string; maxDepth: number }): Promise<ExtractionSource> => {
    const resource = await getResource(id);
    const classes = resource.classes ?? [];
    if (isComparisonClass(classes)) {
        const [comparison, contents] = await Promise.all([getComparison(id), getComparisonContents(id)]);
        const parts = comparisonToProposalSource(contents, comparison);
        const classContext = await loadClassContext(parts.classIds);
        return {
            kind: 'comparison',
            root: parts.root,
            statements: parts.statements,
            ...classContext,
            maxDepth: parts.maxDepth,
            label: comparison.title,
            researchFields: comparison.researchFields.map((field) => ({ id: field.id, label: field.label, _class: ENTITIES.RESOURCE })),
            pathKeyByResourceId: parts.pathKeyByResourceId,
            resourcesByPathKey: parts.resourcesByPathKey,
            sources: parts.sources,
        };
    }
    const bundle = await getStatementsBundleBySubject({ id, maxLevel: maxDepth + 1 });
    const root: DescribedResource = { id: resource.id, label: resource.label, classes };
    const classContext = await loadClassContext(collectClassIds(root, bundle.statements));
    return { kind: 'resource', root, statements: bundle.statements, ...classContext };
};

const nestedResourceCount = (result: ExtractionResult, resourcesByDraftId: Record<string, DescribedResource[]>): number => {
    const ids = new Set<string>();
    result.proposals.forEach((proposal) => {
        if (proposal.depth === 0) {
            return;
        }
        resourcesByDraftId[proposal.key]?.forEach((item) => ids.add(item.id));
    });
    return ids.size;
};

type PreparedExtraction = {
    kind: ExtractionSource['kind'];
    result: ExtractionResult;
    session: ExtractionSession | null;
};

const prepare = (data: ExtractionSource, context?: ExtractionContext): PreparedExtraction => {
    if (data.kind === 'comparison') {
        const result = extractTemplateProposals({
            root: data.root,
            statements: data.statements,
            templatesByClass: data.templatesByClass,
            classLabels: data.classLabels,
            context: {
                ...context,
                label: context?.label?.trim() ? context.label : data.label,
                researchFields: context?.researchFields?.length ? context.researchFields : data.researchFields,
            },
            options: { maxDepth: data.maxDepth },
        });
        if (result.proposals.length === 0) {
            return { kind: 'comparison', result, session: null };
        }
        const resourcesByDraftId = expandResourcesByDraftId(result, data, data.templatesByClass);
        return {
            kind: 'comparison',
            result,
            session: {
                ...prepareExtractedSession(result),
                resourcesByDraftId,
                applyLabel: comparisonApplyLabel(data.sources.length, nestedResourceCount(result, resourcesByDraftId)),
            },
        };
    }
    const result = extractTemplateProposals({ ...data, context });
    return {
        kind: 'resource',
        result,
        session: result.proposals.length > 0 ? prepareExtractedSession(result) : null,
    };
};

type UseTemplateProposalsParams = {
    resourceId?: string | null;
    /** Memoise it in the caller: a new object re-runs the (cheap, synchronous) extraction. */
    context?: ExtractionContext;
};

/** The templates that the structure of a resource (or a comparison) suggests, ready for review. */
const useTemplateProposals = ({ resourceId, context }: UseTemplateProposalsParams) => {
    // a cache entry per visit: SWR hands a cached analysis to the first render of a new mount, and the page pins the first session it gets
    const [visit] = useState(() => guid());
    const { data, isLoading, error, mutate } = useSWR(
        resourceId ? [{ id: resourceId, maxDepth: DEFAULT_MAX_DEPTH, visit }, statementsUrl, 'loadExtractionSource'] : null,
        ([{ id, maxDepth }]) => loadExtractionSource({ id, maxDepth }),
        { shouldRetryOnError: false },
    );

    const prepared = useMemo<PreparedExtraction | null>(() => (data ? prepare(data, context) : null), [data, context]);

    return {
        kind: prepared?.kind ?? null,
        result: prepared?.result ?? null,
        session: prepared?.session ?? null,
        isLoading,
        error,
        reload: mutate,
    };
};

export default useTemplateProposals;
