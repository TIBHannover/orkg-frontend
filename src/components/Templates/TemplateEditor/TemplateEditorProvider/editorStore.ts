import { isEqual } from 'lodash';

import { ACTION_EFFECTS, type TemplateEditorAction } from '@/components/Templates/TemplateEditor/helpers/actions';
import { deriveEdges, type RangeEdgeType } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import type { PersistedDrafts } from '@/components/Templates/TemplateEditor/helpers/draftStorage';
import { collectPendingEntities, type PendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { isSystemTemplate } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import deriveTemplateByClass from '@/components/Templates/TemplateEditor/helpers/templateByClass';
import templateEditorReducer, { createInitialState, selectDirtyIds } from '@/components/Templates/TemplateEditor/helpers/templateEditorReducer';
import type {
    EditorUiState,
    PropertyShapeDraft,
    TemplateDraft,
    TemplateEditorState,
    ValidationIssue,
} from '@/components/Templates/TemplateEditor/helpers/types';
import { validateAll } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';
import type { Template } from '@/services/backend/types';

export type TemplateEditorDerived = {
    dirtyIds: string[];
    issues: ValidationIssue[];
    issuesByTemplate: Record<string, ValidationIssue[]>;
    /** Templates the current user may not edit (system templates, unless a curator). */
    lockedIds: string[];
    /** The template on the canvas describing each class. */
    templateByClass: ReadonlyMap<string, string>;
    /** The wires of the canvas; an unchanged wire keeps its object, so React Flow leaves it alone. */
    edges: RangeEdgeType[];
    /** Every property shape by template id and client key, so a row looks itself up instead of scanning. */
    propertyByKey: ReadonlyMap<string, ReadonlyMap<string, PropertyShapeDraft>>;
    /** The classes and predicates the drafts point at that are only created on Save. */
    pendingEntities: PendingRef[];
    isCurationAllowed: boolean;
    /** Edit mode of the page hosting the canvas; read once by the provider so rows do not each subscribe to the URL. */
    isEditMode: boolean;
};

export type EditorSnapshot = { state: TemplateEditorState; derived: TemplateEditorDerived };

/** The two outside facts the derived values depend on; they come from the page, not from the drafts. */
export type EditorFlags = { isCurationAllowed: boolean; isEditMode: boolean };

export type EditorStore = {
    getSnapshot: () => EditorSnapshot;
    subscribe: (listener: () => void) => () => void;
    /** Applies an action; returns whether the store changed (an edit of a locked template, or any draft change during a save, is refused). */
    dispatch: (action: TemplateEditorAction) => boolean;
    setFlags: (flags: Partial<EditorFlags>) => void;
};

export type CreateEditorStoreOptions = {
    rootId: string;
    templates?: Template[];
    /** Unsaved drafts seeded in place of a fetched template. See `createInitialState`. */
    initialDrafts?: TemplateDraft[];
    /** Drafts restored from the browser storage; they replace `templates` and `initialDrafts`. */
    persisted?: PersistedDrafts;
    ui?: Partial<EditorUiState>;
    isCurationAllowed: boolean;
    isEditMode: boolean;
    /** Called instead of applying an edit to a locked (system) template. */
    onLockedEdit?: () => void;
    /** Called with the label of a predicate the template already has, instead of giving it to a second property. */
    onDuplicateProperty?: (label: string) => void;
    /** Called once per save, instead of applying a change made while that save is running. */
    onEditWhileSaving?: () => void;
};

/** Whether anything on the canvas is unsaved; the leave guard, the banner and the provider all ask this. */
export const selectIsDirty = ({ derived }: EditorSnapshot) => derived.dirtyIds.length > 0;

/** Shared empty list, so a template without issues reads as the same value on every render. */
export const NO_ISSUES: ValidationIssue[] = [];

const editedTemplateId = (action: TemplateEditorAction): string | null => {
    if ('templateId' in action) {
        return action.templateId;
    }
    return action.type === 'template/update' ? action.id : null;
};

/** A template describes a predicate once: the property that already has the predicate an edit asks for, when it is another one. */
const propertyWithSamePredicate = (state: TemplateEditorState, action: TemplateEditorAction): PropertyShapeDraft | null => {
    if (action.type !== 'property/add' && action.type !== 'property/update') {
        return null;
    }
    const path = action.type === 'property/add' ? action.path : action.patch.path;
    if (!path) {
        return null;
    }
    const { id } = path;
    const properties = state.templates[action.templateId]?.properties ?? [];
    // choosing again the predicate a property already has adds no duplicate, even where a loaded template has one
    if (properties.some((property) => property.key === action.key && property.path?.id === id)) {
        return null;
    }
    return properties.find((property) => property.key !== action.key && property.path?.id === id) ?? null;
};

/** Groups the issues per template, keeping the previous array of a template whose issues did not change. */
const groupIssues = (issues: ValidationIssue[], previous: Record<string, ValidationIssue[]>): Record<string, ValidationIssue[]> => {
    const next: Record<string, ValidationIssue[]> = {};
    issues.forEach((issue) => {
        (next[issue.templateId] ??= []).push(issue);
    });
    Object.keys(next).forEach((id) => {
        if (previous[id] && isEqual(previous[id], next[id])) {
            next[id] = previous[id];
        }
    });
    return next;
};

const derivePropertyByKey = (templates: Record<string, TemplateDraft>): ReadonlyMap<string, ReadonlyMap<string, PropertyShapeDraft>> => {
    const byTemplate = new Map<string, ReadonlyMap<string, PropertyShapeDraft>>();
    Object.values(templates).forEach((draft) => {
        byTemplate.set(draft.id, new Map(draft.properties.map((property) => [property.key, property])));
    });
    return byTemplate;
};

const derive = (state: TemplateEditorState, flags: EditorFlags, previous?: TemplateEditorDerived): TemplateEditorDerived => {
    const { isCurationAllowed, isEditMode } = flags;
    const issues = validateAll(state.templates);
    const pendingEntities = collectPendingEntities(Object.values(state.templates));
    const templateByClass = deriveTemplateByClass(state.templates);
    return {
        dirtyIds: selectDirtyIds(state),
        issues,
        issuesByTemplate: groupIssues(issues, previous?.issuesByTemplate ?? {}),
        // system templates are read-only for everyone but curators (a frontend-only safeguard)
        lockedIds: isCurationAllowed
            ? []
            : Object.values(state.templates)
                  .filter(isSystemTemplate)
                  .map((draft) => draft.id),
        templateByClass,
        edges: deriveEdges(state.templates, templateByClass, previous?.edges),
        propertyByKey: derivePropertyByKey(state.templates),
        pendingEntities: previous && isEqual(previous.pendingEntities, pendingEntities) ? previous.pendingEntities : pendingEntities,
        isCurationAllowed,
        isEditMode,
    };
};

/**
 * The editor store outside React: the reducer, the values derived from the drafts (dirtiness,
 * validation, locks) and the subscribers. Components read it through `useEditorSelector`, so a
 * property row only re-renders when its own slice changes. Every edit passes through `dispatch`,
 * which is where the lock of a system template and the one-property-per-predicate rule are enforced.
 */
export const createEditorStore = ({
    rootId,
    templates,
    initialDrafts,
    persisted,
    ui,
    isCurationAllowed,
    isEditMode,
    onLockedEdit,
    onDuplicateProperty,
    onEditWhileSaving,
}: CreateEditorStoreOptions): EditorStore => {
    let state = createInitialState({ rootId, templates, initialDrafts, persisted, ui });
    let flags: EditorFlags = { isCurationAllowed, isEditMode };
    let derived = derive(state, flags);
    let snapshot: EditorSnapshot = { state, derived };
    let hasWarnedWhileSaving = false;
    const listeners = new Set<() => void>();

    const publish = () => {
        snapshot = { state, derived };
        listeners.forEach((listener) => listener());
    };

    const apply = (action: TemplateEditorAction) => {
        const next = templateEditorReducer(state, action);
        if (next === state) {
            return false;
        }
        // the derived values only depend on the drafts, not on the ui or the history
        if (next.templates !== state.templates || next.baselines !== state.baselines) {
            derived = derive(next, flags, derived);
        }
        state = next;
        if (state.ui.savingIds.length === 0) {
            hasWarnedWhileSaving = false;
        }
        publish();
        return true;
    };

    return {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        dispatch: (action) => {
            const effect = ACTION_EFFECTS[action.type];
            // `template/markSaved` replaces the draft with the stored copy: nothing may change a draft, or the set of drafts, under a running save
            if (state.ui.savingIds.length > 0 && effect !== 'passive') {
                if (!hasWarnedWhileSaving) {
                    hasWarnedWhileSaving = true;
                    onEditWhileSaving?.();
                }
                return false;
            }
            const templateId = editedTemplateId(action);
            if (templateId && effect === 'edit' && derived.lockedIds.includes(templateId)) {
                onLockedEdit?.();
                return false;
            }
            const taken = templateId ? propertyWithSamePredicate(state, action) : null;
            if (templateId && taken) {
                onDuplicateProperty?.(taken.path?.label ?? '');
                // the user is shown the property they were about to add a second time
                apply({ type: 'ui/select', selection: { kind: 'property', templateId, key: taken.key } });
                return false;
            }
            return apply(action);
        },
        setFlags: (next) => {
            const merged = { ...flags, ...next };
            if (merged.isCurationAllowed === flags.isCurationAllowed && merged.isEditMode === flags.isEditMode) {
                return;
            }
            flags = merged;
            derived = derive(state, flags, derived);
            publish();
        },
    };
};
