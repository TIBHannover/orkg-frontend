import type { XYPosition } from '@xyflow/react';

import type { EntityType, ExtractionMethod } from '@/services/backend/types';

/**
 * A class or predicate the user asked for in the editor that does not exist in the backend yet: the
 * values of its confirmation dialog, created on Save before the templates that point at it.
 */
export type PendingEntity = {
    kind: 'class' | 'predicate';
    description?: string;
    uri?: string | null;
    /** Classes only; may itself be pending. */
    parentClass?: EntityRef | null;
    /** Classes only: the external ontology the class was picked from. Save imports it by its `uri` instead of creating it. */
    ontology?: string;
};

/** Minimal entity reference used across the editor; assignable to the Autocomplete OptionType. */
export type EntityRef = {
    id: string;
    label: string;
    _class?: EntityType | null;
    uri?: string | null;
    /** Set while the entity only exists in the drafts; its id is then a `tmp-` id. */
    pending?: PendingEntity;
};

/** The range of a property shape: a literal datatype, a class, or nothing. */
export type PropertyRange = { kind: 'datatype'; datatype: EntityRef } | { kind: 'class'; class: EntityRef } | { kind: 'none' };

export type PropertyShapeDraft = {
    /** Client-side stable key (React key, canvas handle id, edge id, selection). Never sent to the backend. */
    key: string;
    /** Backend id of the property shape when it was loaded; informational only. */
    id?: string;
    label?: string;
    path: EntityRef | null;
    placeholder: string;
    description: string;
    minCount: number | null;
    maxCount: number | null;
    range: PropertyRange;
    /** String datatype only. */
    pattern: string;
    /** Integer/Decimal datatypes only; kept as input strings and converted by the request mapper. */
    minInclusive: string;
    maxInclusive: string;
};

export type TemplateDraft = {
    /** Backend id, or a `tmp-<guid>` id while `isNew`. */
    id: string;
    isNew: boolean;
    label: string;
    description: string;
    targetClass: EntityRef | null;
    relations: {
        researchFields: EntityRef[];
        researchProblems: EntityRef[];
    };
    isClosed: boolean;
    hasLabelFormat: boolean;
    formattedLabel: string;
    properties: PropertyShapeDraft[];
    // read-only provenance shown by ItemMetadata (persisted immediately by ItemMetadata, not by Save)
    createdBy: string | null;
    createdAt: string | null;
    extractionMethod: ExtractionMethod;
    observatories: string[];
    organizations: string[];
};

export type EditorSelection = { kind: 'template'; id: string } | { kind: 'property'; templateId: string; key: string } | null;

export type HistoryEntry = {
    templates: Record<string, TemplateDraft>;
    coalesceKey?: string;
    at: number;
};

export type EditorUiState = {
    selection: EditorSelection;
    /** Canvas positions per template id; persisted to localStorage while they are hand-made; never part of the undo history. */
    positions: Record<string, XYPosition>;
    /**
     * Every position comes from the automatic layout: nothing was dragged, dropped at a pointer
     * position or restored. While it holds, templates arriving on the canvas lay the whole graph out again.
     */
    isAutoArranged: boolean;
    /** Templates whose class ranges are resolved into nested templates on the canvas. */
    expandedIds: string[];
    expandAll: boolean;
    /** Classes whose templates the user hid from the canvas; the graph never resolves them again on its own. */
    collapsedClassIds: string[];
    /** Right-hand inspector panel; selecting anything on the canvas re-opens it. */
    isInspectorOpen: boolean;
    savingIds: string[];
    /** Save errors per template id, shown by the inspector and node badges. */
    saveErrors: Record<string, string>;
};

export type TemplateEditorState = {
    rootId: string;
    /** The drafts — the only undoable part of the state. */
    templates: Record<string, TemplateDraft>;
    /** Last loaded/saved copy per id; a draft is dirty when it is new or differs from its baseline. */
    baselines: Record<string, TemplateDraft>;
    ui: EditorUiState;
    history: {
        past: HistoryEntry[];
        future: HistoryEntry[];
    };
};

/** Attached to text edits so a typing burst collapses into a single undo step. */
export type ActionMeta = {
    coalesceKey?: string;
    at?: number;
};

export type IssueCode =
    | 'MISSING_LABEL'
    | 'MISSING_TARGET_CLASS'
    | 'NO_PROPERTIES'
    | 'MISSING_PATH'
    | 'DUPLICATE_PREDICATE'
    | 'MIN_GT_MAX'
    | 'INVALID_PATTERN'
    | 'INCLUSIVE_INVERTED'
    | 'INVALID_INCLUSIVE'
    | 'FORMAT_EMPTY'
    | 'FORMAT_NO_PLACEHOLDER'
    | 'FORMAT_UNKNOWN_PLACEHOLDER'
    | 'CLASS_ALREADY_HAS_TEMPLATE'
    | 'TARGET_CLASS_IS_DATATYPE';

export type ValidationIssue = {
    code: IssueCode;
    level: 'error' | 'warning';
    templateId: string;
    propertyKey?: string;
    message: string;
};
