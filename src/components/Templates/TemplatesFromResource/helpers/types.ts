import type { EntityRef, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import type { Statement, Template } from '@/services/backend/types';

/** A resource of the analysed subgraph, as far as the proposals need to know it. */
export type DescribedResource = {
    id: string;
    label: string;
    classes: string[];
};

/** A property of the resource left out of the proposal because a template that applies to the resource already describes it. */
export type SkippedProperty = {
    path: EntityRef;
    template: EntityRef;
};

/** What the subgraph showed for a proposed property (for review, never sent to the backend). */
export type PropertyEvidence = {
    /** Number of statements with this predicate across the described resources. */
    occurrences: number;
    /** Number of described resources that carry the predicate at least once. */
    resources: number;
    /** A few value labels, in the order they were met. */
    samples: string[];
};

export type TemplateProposal = {
    /** Stable client key (also the temporary id of the draft). */
    key: string;
    /** 0 for the analysed resource itself, 1 for the values of its properties, and so on. */
    depth: number;
    /** The property whose values this template describes; null for the analysed resource. */
    via: EntityRef | null;
    /**
     * The template as the editor would hold it before a save: `isNew`, a temporary id, and a target
     * class that carries a temporary id while `isNewClass` (the class is created together with the template).
     */
    draft: TemplateDraft;
    isNewClass: boolean;
    /** The resources of the subgraph this template describes; they get the target class when the template is created. */
    resources: DescribedResource[];
    /** Evidence per property key. */
    evidence: Record<string, PropertyEvidence>;
    skipped: SkippedProperty[];
};

/** What the caller knows about the analysed resource that the statements do not say. */
export type ExtractionContext = {
    /** Default name of the template of the analysed resource when it has no research problem (a paper title, for instance). */
    label?: string;
    researchFields?: EntityRef[];
    researchProblems?: EntityRef[];
    /** Predicates never proposed as properties (the research problem of a contribution becomes a relation of the template instead). */
    excludedPredicateIds?: string[];
    observatories?: string[];
    organizations?: string[];
};

export type ExtractionOptions = {
    /** How many levels of nested resources are described (the analysed resource is level 0). */
    maxDepth?: number;
    /** How many value labels are kept per property. */
    maxSamples?: number;
};

/**
 * Everything the extraction needs. It is plain data on purpose: a backend endpoint could take
 * the resource id and produce the same `ExtractionResult`, and only `useTemplateProposals` would change.
 */
export type ExtractionInput = {
    root: DescribedResource;
    /** The subgraph of the root (`getStatementsBundleBySubject`). */
    statements: Statement[];
    /** The one template describing each class met in the subgraph, for the classes that have one. */
    templatesByClass: Record<string, Template | undefined>;
    /** Labels of the classes met in the subgraph (statements carry class ids only). */
    classLabels: Record<string, string>;
    context?: ExtractionContext;
    options?: ExtractionOptions;
};

export type ExtractionResult = {
    /** The analysed resource first, then the nested proposals in the order they were reached. */
    proposals: TemplateProposal[];
    /** Templates that already describe the analysed resource through its classes. */
    appliedTemplates: EntityRef[];
    root: DescribedResource;
};
