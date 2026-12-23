import type { XYPosition } from '@xyflow/react';
import { isEqual, omit } from 'lodash';

import { ACTION_EFFECTS, type TemplateEditorAction } from '@/components/Templates/TemplateEditor/helpers/actions';
import type { PersistedDrafts } from '@/components/Templates/TemplateEditor/helpers/draftStorage';
import { renamePlaceholders } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import { replacePendingIdsInAll } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { isNumberRange, isStringRange, linkedClass, linkedClassIds } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { settleSelection } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';
import deriveTemplateByClass from '@/components/Templates/TemplateEditor/helpers/templateByClass';
import { createEmptyPropertyShapeDraft, toTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type {
    EditorSelection,
    EditorUiState,
    HistoryEntry,
    PropertyShapeDraft,
    TemplateDraft,
    TemplateEditorState,
} from '@/components/Templates/TemplateEditor/helpers/types';
import type { Template } from '@/services/backend/types';

export const MAX_HISTORY = 100;
export const COALESCE_MS = 800;

const isUndoable = (action: TemplateEditorAction) => ACTION_EFFECTS[action.type] === 'edit' || ACTION_EFFECTS[action.type] === 'canvas';

export const createInitialUiState = (overrides: Partial<EditorUiState> = {}): EditorUiState => ({
    selection: null,
    positions: {},
    expandedIds: [],
    expandAll: false,
    collapsedClassIds: [],
    isInspectorOpen: true,
    savingIds: [],
    saveErrors: {},
    ...overrides,
    // an arrangement that comes with the editor (remembered or restored) may have been made by hand
    isAutoArranged: overrides.isAutoArranged ?? Object.keys(overrides.positions ?? {}).length === 0,
});

export const createInitialState = ({
    rootId,
    templates = [],
    initialDrafts = [],
    persisted,
    ui = {},
}: {
    rootId: string;
    templates?: Template[];
    /** Unsaved drafts to open with (the new-template page). They are new and dirty, with no baseline, the way `template/createNew` adds one. */
    initialDrafts?: TemplateDraft[];
    /** Drafts restored from the browser storage; they replace `templates` and `initialDrafts` entirely. */
    persisted?: PersistedDrafts;
    ui?: Partial<EditorUiState>;
}): TemplateEditorState => {
    if (persisted) {
        return {
            rootId: persisted.rootId,
            templates: persisted.templates,
            baselines: persisted.baselines,
            ui: createInitialUiState({
                expandedIds: persisted.ui.expandedIds.length > 0 ? persisted.ui.expandedIds : [persisted.rootId],
                collapsedClassIds: persisted.ui.collapsedClassIds,
                positions: persisted.ui.positions,
                isAutoArranged: persisted.ui.isAutoArranged,
                selection: { kind: 'template', id: persisted.rootId },
            }),
            // the history is not persisted: undo starts fresh after a reload
            history: { past: [], future: [] },
        };
    }
    const hydrated = Object.fromEntries(templates.map((template) => [template.id, toTemplateDraft(template)]));
    const seeded = Object.fromEntries(initialDrafts.map((draft) => [draft.id, { ...draft, isNew: true }]));
    const seededIds = initialDrafts.map((draft) => draft.id);
    const expandedIds = seededIds.length > 0 ? [rootId, ...seededIds.filter((id) => id !== rootId)] : [rootId];
    const selection: EditorSelection = seededIds.length > 0 ? { kind: 'template', id: rootId } : null;
    return {
        rootId,
        templates: { ...hydrated, ...seeded },
        // seeded drafts have no baseline, so they stay dirty until Save (same as template/createNew)
        baselines: hydrated,
        ui: createInitialUiState({ expandedIds, selection, ...ui }),
        history: { past: [], future: [] },
    };
};

export const isDraftDirty = (state: Pick<TemplateEditorState, 'templates' | 'baselines'>, id: string): boolean => {
    const draft = state.templates[id];
    if (!draft) {
        return false;
    }
    return draft.isNew || !isEqual(draft, state.baselines[id]);
};

export const selectDirtyIds = (state: Pick<TemplateEditorState, 'templates' | 'baselines'>): string[] =>
    Object.keys(state.templates).filter((id) => isDraftDirty(state, id));

const updateTemplate = (state: TemplateEditorState, id: string, update: (draft: TemplateDraft) => TemplateDraft): TemplateEditorState => {
    const draft = state.templates[id];
    if (!draft) {
        return state;
    }
    const next = update(draft);
    if (next === draft) {
        return state;
    }
    return { ...state, templates: { ...state.templates, [id]: next } };
};

const updateProperty = (
    state: TemplateEditorState,
    templateId: string,
    key: string,
    update: (property: PropertyShapeDraft, draft: TemplateDraft) => PropertyShapeDraft,
): TemplateEditorState =>
    updateTemplate(state, templateId, (draft) => {
        const index = draft.properties.findIndex((property) => property.key === key);
        if (index === -1) {
            return draft;
        }
        const next = update(draft.properties[index], draft);
        if (next === draft.properties[index]) {
            return draft;
        }
        const properties = [...draft.properties];
        properties[index] = next;
        return { ...draft, properties };
    });

/** The formatted label names a property by its predicate id: when the predicate of a property is replaced, the label keeps naming that property. */
const followReplacedPredicate = (previous: TemplateEditorState, next: TemplateEditorState, templateId: string, key: string): TemplateEditorState =>
    updateTemplate(next, templateId, (draft) => {
        const pathIdIn = (properties: PropertyShapeDraft[] = []) => properties.find((property) => property.key === key)?.path?.id;
        const before = pathIdIn(previous.templates[templateId]?.properties);
        const after = pathIdIn(draft.properties);
        if (!before || !after || before === after || draft.properties.some((property) => property.path?.id === before)) {
            return draft;
        }
        const formattedLabel = renamePlaceholders(draft.formattedLabel, { [before]: after });
        return formattedLabel === draft.formattedLabel ? draft : { ...draft, formattedLabel };
    });

const applyRange = (property: PropertyShapeDraft, range: PropertyShapeDraft['range']): PropertyShapeDraft => ({
    ...property,
    range,
    // constraints only make sense for their datatype; clear them when the range moves away
    pattern: isStringRange(range) ? property.pattern : '',
    minInclusive: isNumberRange(range) ? property.minInclusive : '',
    maxInclusive: isNumberRange(range) ? property.maxInclusive : '',
});

const linkProperty = (state: TemplateEditorState, templateId: string, key: string, targetTemplateId: string): TemplateEditorState => {
    const target = state.templates[targetTemplateId];
    if (!target?.targetClass) {
        return state;
    }
    const { targetClass } = target;
    return updateProperty(state, templateId, key, (property) =>
        // already pointing at that class (e.g. a template created for the property's own class): keep the draft untouched
        property.range.kind === 'class' && property.range.class.id === targetClass.id
            ? property
            : applyRange(property, { kind: 'class', class: targetClass }),
    );
};

/** A template put at a chosen place: the arrangement is not the automatic layout any more. */
const withPosition = (ui: EditorUiState, id: string, position: XYPosition): EditorUiState => ({
    ...ui,
    positions: { ...ui.positions, [id]: position },
    isAutoArranged: false,
});

const addDraft = (
    state: TemplateEditorState,
    draft: TemplateDraft,
    { position, asBaseline }: { position?: XYPosition; asBaseline: boolean },
): TemplateEditorState => ({
    ...state,
    templates: { ...state.templates, [draft.id]: draft },
    baselines: asBaseline ? { ...state.baselines, [draft.id]: draft } : state.baselines,
    ui: position ? withPosition(state.ui, draft.id, position) : state.ui,
});

const withoutKey = <T>(record: Record<string, T>, key: string): Record<string, T> => (key in record ? omit(record, [key]) : record);

const renameKey = <T>(record: Record<string, T>, from: string, to: string): Record<string, T> => {
    if (!(from in record)) {
        return record;
    }
    const { [from]: value, ...rest } = record;
    return { ...rest, [to]: value };
};

/** Applies a change to the drafts of every history entry, keeping the entries it leaves untouched. */
const mapHistory = (
    history: TemplateEditorState['history'],
    map: (templates: Record<string, TemplateDraft>) => Record<string, TemplateDraft>,
): TemplateEditorState['history'] => {
    const patch = (entries: HistoryEntry[]) =>
        entries.map((entry) => {
            const templates = map(entry.templates);
            return templates === entry.templates ? entry : { ...entry, templates };
        });
    return { past: patch(history.past), future: patch(history.future) };
};

const withExpanded = (ui: EditorUiState, id: string): EditorUiState =>
    ui.expandedIds.includes(id) ? ui : { ...ui, expandedIds: [...ui.expandedIds, id] };

/** Every template reachable from `from` over the class links of the loaded templates, not passing through `excluding`. */
const reachableFrom = (templates: Record<string, TemplateDraft>, from: string, excluding?: string): Set<string> => {
    const byClass = deriveTemplateByClass(excluding ? omit(templates, [excluding]) : templates);
    const seen = new Set<string>();
    const queue = [from];
    while (queue.length > 0) {
        const id = queue.shift() as string;
        if (seen.has(id) || !templates[id]) {
            continue;
        }
        seen.add(id);
        linkedClassIds(templates[id]).forEach((classId) => {
            const target = byClass.get(classId);
            if (target && !seen.has(target)) {
                queue.push(target);
            }
        });
    }
    return seen;
};

/**
 * The templates that leave the canvas when `id` is collapsed: the template itself and everything
 * only reachable through it. The opened template and what stays reachable from it are kept.
 */
export const selectCollapseIds = (state: TemplateEditorState, id: string): string[] => {
    if (id === state.rootId || !state.templates[id]) {
        return [];
    }
    const kept = reachableFrom(state.templates, state.rootId, id);
    return [...reachableFrom(state.templates, id)].filter((candidate) => candidate !== state.rootId && !kept.has(candidate));
};

const withoutCollapsedClasses = (ui: EditorUiState, classIds: (string | null | undefined)[]): EditorUiState => {
    const ids = classIds.filter((classId): classId is string => !!classId);
    if (ids.length === 0 || !ui.collapsedClassIds.some((classId) => ids.includes(classId))) {
        return ui;
    }
    return { ...ui, collapsedClassIds: ui.collapsedClassIds.filter((classId) => !ids.includes(classId)) };
};

/** Drops templates from the canvas; their classes stay collapsed so the graph does not load them again. */
const removeTemplates = (state: TemplateEditorState, ids: string[]): TemplateEditorState => {
    const removed = new Set(ids);
    const templates = omit(state.templates, ids);
    const collapsedClassIds = [
        ...state.ui.collapsedClassIds,
        ...ids.map((id) => state.templates[id]?.targetClass?.id).filter((classId): classId is string => !!classId),
    ];
    return {
        ...state,
        templates,
        // baselines stay: undo brings the drafts back, and they must still compare against what was loaded
        ui: {
            ...state.ui,
            selection: settleSelection(templates, state.ui.selection),
            positions: omit(state.ui.positions, ids),
            expandedIds: state.ui.expandedIds.filter((id) => !removed.has(id)),
            collapsedClassIds: [...new Set(collapsedClassIds)],
            saveErrors: omit(state.ui.saveErrors, ids),
        },
    };
};

const baseReducer = (state: TemplateEditorState, action: TemplateEditorAction): TemplateEditorState => {
    switch (action.type) {
        case 'template/hydrate': {
            const existing = state.templates[action.template.id];
            if (existing && isDraftDirty(state, existing.id)) {
                // never clobber user edits with a (re)fetch
                return state;
            }
            const keyFor = existing
                ? (propertyId: string | undefined) => existing.properties.find((property) => property.id && property.id === propertyId)?.key
                : undefined;
            const draft = toTemplateDraft(action.template, keyFor);
            if (existing && isEqual(existing, draft)) {
                return state;
            }
            const next = addDraft(state, draft, { asBaseline: true });
            return {
                ...next,
                ui: withoutCollapsedClasses(next.ui, [draft.targetClass?.id]),
                // undo never removes a template that was merely loaded
                history: mapHistory(next.history, (templates) => (templates[draft.id] ? templates : { ...templates, [draft.id]: draft })),
            };
        }
        case 'template/markSaved': {
            const previousId = action.previousId ?? action.id;
            const existing = state.templates[previousId];
            let draft: TemplateDraft;
            if (action.saved) {
                const keyFor = existing
                    ? (propertyId: string | undefined, index: number) =>
                          existing.properties.find((property) => property.id && property.id === propertyId)?.key ?? existing.properties[index]?.key
                    : undefined;
                draft = toTemplateDraft(action.saved, keyFor);
            } else if (existing) {
                // created but not read back: no baseline, so it stays dirty and the next save updates it instead of creating it again
                draft = { ...existing, id: action.id, isNew: false };
            } else {
                return state;
            }
            const templates = { ...withoutKey(state.templates, previousId), [draft.id]: draft };
            const baselines = action.saved
                ? { ...withoutKey(state.baselines, previousId), [draft.id]: draft }
                : withoutKey(state.baselines, previousId);
            let { selection } = state.ui;
            if (selection?.kind === 'template' && selection.id === previousId) {
                selection = { ...selection, id: draft.id };
            } else if (selection?.kind === 'property' && selection.templateId === previousId) {
                selection = { ...selection, templateId: draft.id };
            }
            return {
                ...state,
                rootId: state.rootId === previousId ? draft.id : state.rootId,
                templates,
                baselines,
                ui: {
                    ...state.ui,
                    selection,
                    positions: renameKey(state.ui.positions, previousId, draft.id),
                    expandedIds: state.ui.expandedIds.map((id) => (id === previousId ? draft.id : id)),
                    savingIds: state.ui.savingIds.filter((id) => id !== previousId),
                    saveErrors: withoutKey(state.ui.saveErrors, previousId),
                },
                history: { past: [], future: [] },
            };
        }
        case 'entities/resolve': {
            const templates = replacePendingIdsInAll(state.templates, action.idMap);
            if (templates === state.templates) {
                return state;
            }
            // the entities exist now: no undo or redo may bring their temporary ids (and a second creation) back
            const { collapsedClassIds } = state.ui;
            return {
                ...state,
                templates,
                baselines: replacePendingIdsInAll(state.baselines, action.idMap),
                ui: collapsedClassIds.some((classId) => action.idMap[classId])
                    ? { ...state.ui, collapsedClassIds: collapsedClassIds.map((classId) => action.idMap[classId] ?? classId) }
                    : state.ui,
                history: mapHistory(state.history, (entryTemplates) => replacePendingIdsInAll(entryTemplates, action.idMap)),
            };
        }
        case 'template/addExisting': {
            const existing = state.templates[action.template.id];
            const draft = existing ?? toTemplateDraft(action.template);
            let next = existing ? state : addDraft(state, draft, { asBaseline: true });
            if (action.position) {
                next = { ...next, ui: withPosition(next.ui, draft.id, action.position) };
            }
            if (action.linkFrom) {
                next = linkProperty(next, action.linkFrom.templateId, action.linkFrom.key, draft.id);
            }
            return { ...next, ui: withoutCollapsedClasses(next.ui, [draft.targetClass?.id]) };
        }
        case 'template/createNew': {
            let next = addDraft(state, action.draft, { position: action.position, asBaseline: false });
            next = {
                ...next,
                ui: withoutCollapsedClasses(
                    { ...next.ui, expandedIds: [...next.ui.expandedIds, action.draft.id], selection: { kind: 'template', id: action.draft.id } },
                    [action.draft.targetClass?.id],
                ),
            };
            if (action.linkFrom) {
                next = linkProperty(next, action.linkFrom.templateId, action.linkFrom.key, action.draft.id);
            }
            return next;
        }
        case 'template/removeFromCanvas': {
            if (action.id === state.rootId || !state.templates[action.id]) {
                return state;
            }
            return removeTemplates(state, [action.id]);
        }
        case 'template/collapse': {
            const ids = selectCollapseIds(state, action.id);
            return ids.length === 0 ? state : removeTemplates(state, ids);
        }
        case 'template/update':
            return updateTemplate(state, action.id, (draft) => ({ ...draft, ...action.patch }));
        case 'template/updateProvenance': {
            if (!state.templates[action.id]) {
                return state;
            }
            // ItemMetadata has already stored it: mirror it into the draft, its baseline and the history,
            // so the template neither reads as changed nor loses it on undo
            const provenance = {
                observatories: action.observatoryId ? [action.observatoryId] : [],
                organizations: action.organizationId ? [action.organizationId] : [],
            };
            const withProvenance = (record: Record<string, TemplateDraft>) =>
                record[action.id] ? { ...record, [action.id]: { ...record[action.id], ...provenance } } : record;
            return {
                ...state,
                templates: withProvenance(state.templates),
                baselines: withProvenance(state.baselines),
                history: mapHistory(state.history, withProvenance),
            };
        }
        case 'property/add':
            return updateTemplate(state, action.templateId, (draft) => {
                const property = createEmptyPropertyShapeDraft({
                    key: action.key,
                    path: action.path ?? null,
                    range: action.range ?? { kind: 'none' },
                });
                const properties = [...draft.properties];
                properties.splice(action.index ?? properties.length, 0, property);
                return { ...draft, properties };
            });
        case 'property/update': {
            const next = updateProperty(state, action.templateId, action.key, (property) => ({ ...property, ...action.patch }));
            return 'path' in action.patch ? followReplacedPredicate(state, next, action.templateId, action.key) : next;
        }
        case 'property/setRange': {
            const next = updateProperty(state, action.templateId, action.key, (property) => applyRange(property, action.range));
            const wantedClass = linkedClass(action.range);
            if (next === state || !wantedClass) {
                return next;
            }
            // an explicit choice of a class asks to see its template: lift a collapse and resolve the owner's links
            return { ...next, ui: withExpanded(withoutCollapsedClasses(next.ui, [wantedClass.id]), action.templateId) };
        }
        case 'property/remove': {
            const next = updateTemplate(state, action.templateId, (draft) => {
                if (!draft.properties.some((property) => property.key === action.key)) {
                    return draft;
                }
                return { ...draft, properties: draft.properties.filter((property) => property.key !== action.key) };
            });
            if (next === state) {
                return state;
            }
            return { ...next, ui: { ...next.ui, selection: settleSelection(next.templates, state.ui.selection) } };
        }
        case 'property/reorder':
            return updateTemplate(state, action.templateId, (draft) => {
                const byKey = new Map(draft.properties.map((property) => [property.key, property]));
                const ordered = action.keys.map((key) => byKey.get(key)).filter((property): property is PropertyShapeDraft => !!property);
                if (ordered.length !== draft.properties.length || ordered.every((property, index) => property === draft.properties[index])) {
                    return draft;
                }
                return { ...draft, properties: ordered };
            });
        case 'property/linkToTemplate':
            return linkProperty(state, action.templateId, action.key, action.targetTemplateId);
        case 'property/unlink':
            return updateProperty(state, action.templateId, action.key, (property) => applyRange(property, { kind: 'none' }));
        case 'ui/select': {
            // selecting something always reveals the inspector, even when the selection did not change
            const isInspectorOpen = state.ui.isInspectorOpen || action.selection !== null;
            if (isEqual(state.ui.selection, action.selection) && isInspectorOpen === state.ui.isInspectorOpen) {
                return state;
            }
            return { ...state, ui: { ...state.ui, selection: action.selection, isInspectorOpen } };
        }
        case 'ui/setPositions':
            return {
                ...state,
                ui: { ...state.ui, positions: { ...state.ui.positions, ...action.positions }, isAutoArranged: action.isAutoLayout ?? false },
            };
        case 'ui/expand': {
            // "load linked templates" also lifts the collapse of the classes this template points at
            const ui = withoutCollapsedClasses(state.ui, state.templates[action.id] ? linkedClassIds(state.templates[action.id]) : []);
            if (ui === state.ui && state.ui.expandedIds.includes(action.id)) {
                return state;
            }
            return { ...state, ui: withExpanded(ui, action.id) };
        }
        case 'ui/expandAll':
            return { ...state, ui: { ...state.ui, expandAll: action.value, collapsedClassIds: action.value ? [] : state.ui.collapsedClassIds } };
        case 'ui/setInspectorOpen':
            return state.ui.isInspectorOpen === action.value ? state : { ...state, ui: { ...state.ui, isInspectorOpen: action.value } };
        case 'ui/setSaving':
            return { ...state, ui: { ...state.ui, savingIds: action.ids } };
        case 'ui/setSaveError':
            return {
                ...state,
                ui: {
                    ...state.ui,
                    saveErrors: action.message ? { ...state.ui.saveErrors, [action.id]: action.message } : withoutKey(state.ui.saveErrors, action.id),
                },
            };
        case 'editor/reset':
            return action.state;
        default:
            // history/undo and history/redo are handled by `templateEditorReducer`
            return state;
    }
};

const restoreTemplates = (
    state: TemplateEditorState,
    templates: TemplateEditorState['templates'],
    history: TemplateEditorState['history'],
): TemplateEditorState => {
    const selection = settleSelection(templates, state.ui.selection);
    return { ...state, templates, history, ui: selection === state.ui.selection ? state.ui : { ...state.ui, selection } };
};

/**
 * The base reducer with an undo/redo history of the drafts. Only `templates` is
 * snapshotted: positions and baselines never move on undo, and the selection only gives way
 * when what it points at is gone. Edits carrying the same `coalesceKey` within COALESCE_MS
 * extend the previous entry so a typing burst is one step.
 */
const templateEditorReducer = (state: TemplateEditorState, action: TemplateEditorAction): TemplateEditorState => {
    if (action.type === 'history/undo') {
        const entry = state.history.past.at(-1);
        if (!entry) {
            return state;
        }
        return restoreTemplates(state, entry.templates, {
            past: state.history.past.slice(0, -1),
            future: [{ templates: state.templates, at: Date.now() }, ...state.history.future],
        });
    }
    if (action.type === 'history/redo') {
        const [entry, ...future] = state.history.future;
        if (!entry) {
            return state;
        }
        return restoreTemplates(state, entry.templates, {
            past: [...state.history.past, { templates: state.templates, at: Date.now() }],
            future,
        });
    }
    const next = baseReducer(state, action);
    if (!isUndoable(action) || next.templates === state.templates) {
        return next;
    }

    const meta = 'meta' in action ? action.meta : undefined;
    const at = meta?.at ?? Date.now();
    const last = state.history.past.at(-1);
    const coalesce = !!meta?.coalesceKey && !!last && last.coalesceKey === meta.coalesceKey && at - last.at < COALESCE_MS;
    const past = coalesce
        ? [...state.history.past.slice(0, -1), { ...last, at }]
        : [...state.history.past, { templates: state.templates, coalesceKey: meta?.coalesceKey, at }].slice(-MAX_HISTORY);
    return { ...next, history: { past, future: [] } };
};

export default templateEditorReducer;
