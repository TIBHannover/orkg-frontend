import { describe, expect, it } from 'vitest';

import { makeProperty, makeState, makeTemplate, nestedTemplate, rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { collectPendingEntities, createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import templateEditorReducer, {
    COALESCE_MS,
    createInitialState,
    MAX_HISTORY,
    selectDirtyIds,
} from '@/components/Templates/TemplateEditor/helpers/templateEditorReducer';
import { createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateEditorState } from '@/components/Templates/TemplateEditor/helpers/types';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';

const reduce = (state: TemplateEditorState, ...actions: Parameters<typeof templateEditorReducer>[1][]) =>
    actions.reduce((current, action) => templateEditorReducer(current, action), state);

describe('templateEditorReducer', () => {
    it('seeds unsaved drafts as new and dirty, without a baseline or a history entry', () => {
        const draft = createEmptyTemplateDraft({ label: 'Extracted', targetClass: { id: 'tmp-class-1', label: 'Extracted [C]' } });
        const state = createInitialState({ rootId: draft.id, initialDrafts: [{ ...draft, isNew: false }] });
        expect(state.rootId).toBe(draft.id);
        expect(state.templates[draft.id].isNew).toBe(true);
        expect(state.baselines[draft.id]).toBeUndefined();
        expect(selectDirtyIds(state)).toEqual([draft.id]);
        expect(state.ui.selection).toEqual({ kind: 'template', id: draft.id });
        expect(state.ui.expandedIds).toEqual([draft.id]);
        expect(state.history.past).toEqual([]);
    });

    it('hydrates templates into drafts with stable client keys and no dirtiness', () => {
        const state = makeState();
        expect(Object.keys(state.templates)).toEqual(['R1', 'R2']);
        expect(state.templates.R1.properties).toHaveLength(2);
        expect(state.templates.R1.properties[0].range).toEqual({ kind: 'datatype', datatype: expect.objectContaining({ id: CLASSES.STRING }) });
        expect(state.templates.R1.properties[1].range).toEqual({ kind: 'class', class: expect.objectContaining({ id: 'C2' }) });
        expect(selectDirtyIds(state)).toEqual([]);
    });

    it('adds, updates, reorders and removes properties and tracks dirtiness', () => {
        let state = makeState();
        state = reduce(state, { type: 'property/add', templateId: 'R1', key: 'new', path: { id: 'P9', label: 'nine' } });
        expect(state.templates.R1.properties.map((p) => p.key)).toContain('new');
        expect(selectDirtyIds(state)).toEqual(['R1']);

        state = reduce(state, { type: 'property/update', templateId: 'R1', key: 'new', patch: { placeholder: 'hello', minCount: 2, maxCount: 3 } });
        expect(state.templates.R1.properties.at(-1)).toMatchObject({ placeholder: 'hello', minCount: 2, maxCount: 3 });

        const keys = state.templates.R1.properties.map((p) => p.key);
        state = reduce(state, { type: 'property/reorder', templateId: 'R1', keys: [...keys].reverse() });
        expect(state.templates.R1.properties.map((p) => p.key)).toEqual([...keys].reverse());

        state = reduce(state, { type: 'property/remove', templateId: 'R1', key: 'new' });
        expect(state.templates.R1.properties.map((p) => p.key)).not.toContain('new');
    });

    it('keeps the formatted label on a property whose predicate is replaced', () => {
        let state = makeState();
        const [first, second] = state.templates.R1.properties;
        state = reduce(state, { type: 'template/update', id: 'R1', patch: { hasLabelFormat: true, formattedLabel: '{Pps1} of {Pps2}' } });

        state = reduce(state, { type: 'property/update', templateId: 'R1', key: first.key, patch: { path: { id: 'P9', label: 'amount' } } });
        expect(state.templates.R1.formattedLabel).toBe('{P9} of {Pps2}');
        // one step back restores the predicate and the label together
        expect(reduce(state, { type: 'history/undo' }).templates.R1.formattedLabel).toBe('{Pps1} of {Pps2}');

        // a predicate another property still has keeps its placeholder
        state = reduce(state, { type: 'property/update', templateId: 'R1', key: first.key, patch: { path: second.path } });
        state = reduce(state, { type: 'property/update', templateId: 'R1', key: first.key, patch: { path: { id: 'P7', label: 'other' } } });
        expect(state.templates.R1.formattedLabel).toBe('{Pps2} of {Pps2}');
        state = reduce(state, { type: 'property/update', templateId: 'R1', key: second.key, patch: { description: 'unrelated' } });
        expect(state.templates.R1.formattedLabel).toBe('{Pps2} of {Pps2}');
    });

    it('clears constraints that no longer apply when the range changes', () => {
        let state = makeState();
        const [stringProperty] = state.templates.R1.properties;
        expect(stringProperty.pattern).toBe('^a$');
        state = reduce(state, {
            type: 'property/setRange',
            templateId: 'R1',
            key: stringProperty.key,
            range: { kind: 'datatype', datatype: { id: CLASSES.INTEGER, label: 'Integer' } },
        });
        expect(state.templates.R1.properties[0].pattern).toBe('');
        state = reduce(state, { type: 'property/update', templateId: 'R1', key: stringProperty.key, patch: { minInclusive: '3' } });
        state = reduce(state, {
            type: 'property/setRange',
            templateId: 'R1',
            key: stringProperty.key,
            range: { kind: 'class', class: { id: 'C2', label: 'C2' } },
        });
        expect(state.templates.R1.properties[0].minInclusive).toBe('');
    });

    it('links a property to a template by taking over its target class, and unlinks it', () => {
        let state = makeState();
        const [{ key }] = state.templates.R1.properties;
        state = reduce(state, { type: 'property/linkToTemplate', templateId: 'R1', key, targetTemplateId: 'R2' });
        expect(state.templates.R1.properties[0].range).toEqual({ kind: 'class', class: expect.objectContaining({ id: 'C2' }) });
        state = reduce(state, { type: 'property/unlink', templateId: 'R1', key });
        expect(state.templates.R1.properties[0].range).toEqual({ kind: 'none' });
    });

    it('ignores links to templates without a target class', () => {
        const state = makeState([rootTemplate, makeTemplate({ id: 'R3', targetClass: undefined })]);
        const [{ key }] = state.templates.R1.properties;
        const next = reduce(state, { type: 'property/linkToTemplate', templateId: 'R1', key, targetTemplateId: 'R3' });
        expect(next).toBe(state);
    });

    it('undoes and redoes draft edits without touching positions or selection', () => {
        let state = makeState();
        state = reduce(state, { type: 'ui/setPositions', positions: { R1: { x: 10, y: 20 } } });
        state = reduce(state, { type: 'template/update', id: 'R1', patch: { label: 'Renamed' } });
        state = reduce(state, { type: 'ui/select', selection: { kind: 'template', id: 'R1' } });
        expect(state.history.past).toHaveLength(1);

        state = reduce(state, { type: 'history/undo' });
        expect(state.templates.R1.label).toBe('Template R1');
        expect(state.ui.positions.R1).toEqual({ x: 10, y: 20 });
        expect(state.ui.selection).toEqual({ kind: 'template', id: 'R1' });
        expect(selectDirtyIds(state)).toEqual([]);

        state = reduce(state, { type: 'history/redo' });
        expect(state.templates.R1.label).toBe('Renamed');
        expect(state.history.future).toHaveLength(0);
    });

    it('resolves pending entities in every draft and history entry without recording an undo step', () => {
        const pendingClass = createPendingRef('class', { label: 'New class' });
        const pendingPredicate = createPendingRef('predicate', { label: 'new property' });
        const pendingRange = createPendingRef('class', { label: 'New range', parentClass: pendingClass });
        let state = makeState();
        const [first, second] = state.templates.R1.properties;
        state = reduce(
            state,
            { type: 'template/update', id: 'R1', patch: { targetClass: pendingClass } },
            { type: 'property/update', templateId: 'R1', key: first.key, patch: { path: pendingPredicate } },
            { type: 'property/setRange', templateId: 'R1', key: second.key, range: { kind: 'class', class: pendingRange } },
            { type: 'template/update', id: 'R1', patch: { label: 'Renamed' } },
        );
        expect(state.history.past).toHaveLength(4);

        const idMap = { [pendingClass.id]: 'C10', [pendingPredicate.id]: 'P10', [pendingRange.id]: 'C11' };
        const resolved = reduce(state, { type: 'entities/resolve', idMap });
        expect(resolved.templates.R1.targetClass).toEqual({ id: 'C10', label: 'New class', _class: ENTITIES.CLASS });
        expect(resolved.templates.R1.properties[0].path).toEqual({ id: 'P10', label: 'new property', _class: ENTITIES.PREDICATE });
        expect(resolved.templates.R1.properties[1].range).toEqual({
            kind: 'class',
            class: { id: 'C11', label: 'New range', _class: ENTITIES.CLASS },
        });
        expect(collectPendingEntities(Object.values(resolved.templates))).toEqual([]);
        // not an undo step of its own, and the untouched draft keeps its identity
        expect(resolved.history.past).toHaveLength(4);
        expect(resolved.history.future).toHaveLength(0);
        expect(resolved.templates.R2).toBe(state.templates.R2);

        // undo walks back through the edits but never brings a temporary id back
        let undone = reduce(resolved, { type: 'history/undo' });
        expect(undone.templates.R1.label).toBe('Template R1');
        expect(undone.templates.R1.targetClass?.id).toBe('C10');
        expect(undone.templates.R1.properties[1].range).toEqual({ kind: 'class', class: expect.objectContaining({ id: 'C11' }) });
        undone = reduce(undone, { type: 'history/undo' });
        expect(undone.templates.R1.properties[1].range).toEqual({ kind: 'class', class: expect.objectContaining({ id: 'C2' }) });
        expect(undone.templates.R1.properties[0].path?.id).toBe('P10');
        undone = reduce(undone, { type: 'history/undo' });
        expect(undone.templates.R1.targetClass?.id).toBe('C10');
        expect(collectPendingEntities(Object.values(undone.templates))).toEqual([]);
        // the redo stack was rewritten as well
        const redone = reduce(undone, { type: 'history/redo' }, { type: 'history/redo' }, { type: 'history/redo' });
        expect(redone.templates.R1.label).toBe('Renamed');
        expect(collectPendingEntities(Object.values(redone.templates))).toEqual([]);
    });

    it('ignores an entity resolution that matches nothing', () => {
        const state = makeState();
        expect(reduce(state, { type: 'entities/resolve', idMap: { 'tmp-class-x': 'C1' } })).toBe(state);
    });

    it('coalesces a typing burst into one undo step and caps the history', () => {
        let state = makeState();
        const at = 1_000_000;
        state = reduce(
            state,
            { type: 'template/update', id: 'R1', patch: { label: 'R' }, meta: { coalesceKey: 'R1:label', at } },
            { type: 'template/update', id: 'R1', patch: { label: 'Re' }, meta: { coalesceKey: 'R1:label', at: at + 100 } },
            { type: 'template/update', id: 'R1', patch: { label: 'Ren' }, meta: { coalesceKey: 'R1:label', at: at + 200 } },
        );
        expect(state.history.past).toHaveLength(1);
        state = reduce(state, {
            type: 'template/update',
            id: 'R1',
            patch: { label: 'Rena' },
            meta: { coalesceKey: 'R1:label', at: at + 200 + COALESCE_MS },
        });
        expect(state.history.past).toHaveLength(2);
        state = reduce(state, { type: 'history/undo' });
        expect(state.templates.R1.label).toBe('Ren');
        state = reduce(state, { type: 'history/undo' });
        expect(state.templates.R1.label).toBe('Template R1');

        for (let i = 0; i < MAX_HISTORY + 10; i += 1) {
            state = reduce(state, { type: 'template/update', id: 'R1', patch: { label: `label ${i}` } });
        }
        expect(state.history.past).toHaveLength(MAX_HISTORY);
    });

    it('never clobbers a dirty draft on hydrate and keeps undo from unloading a template', () => {
        let state = makeState([rootTemplate]);
        state = reduce(state, { type: 'template/update', id: 'R1', patch: { label: 'Edited' } });
        state = reduce(state, { type: 'template/hydrate', template: { ...rootTemplate, label: 'Server label' } });
        expect(state.templates.R1.label).toBe('Edited');

        state = reduce(state, { type: 'template/hydrate', template: nestedTemplate });
        expect(state.templates.R2).toBeDefined();
        state = reduce(state, { type: 'history/undo' });
        expect(state.templates.R2).toBeDefined();
        expect(state.templates.R1.label).toBe('Template R1');
    });

    it('moves the selection off a property that an undo or a redo takes away', () => {
        const added = { kind: 'property', templateId: 'R1', key: 'added' } as const;
        let state = reduce(
            makeState([rootTemplate]),
            { type: 'property/add', templateId: 'R1', key: 'added' },
            { type: 'ui/select', selection: added },
        );
        state = reduce(state, { type: 'history/undo' });
        expect(state.ui.selection).toEqual({ kind: 'template', id: 'R1' });

        state = reduce(
            state,
            { type: 'history/redo' },
            { type: 'ui/select', selection: added },
            { type: 'property/remove', templateId: 'R1', key: 'added' },
        );
        state = reduce(state, { type: 'history/undo' }, { type: 'ui/select', selection: added }, { type: 'history/redo' });
        expect(state.ui.selection).toEqual({ kind: 'template', id: 'R1' });
    });

    it('knows whether the arrangement is still the automatic layout', () => {
        const laidOut = reduce(makeState([rootTemplate]), { type: 'ui/setPositions', positions: { R1: { x: 20, y: 20 } }, isAutoLayout: true });
        expect(makeState([rootTemplate]).ui.isAutoArranged).toBe(true);
        expect(laidOut.ui.isAutoArranged).toBe(true);

        // a drag
        expect(reduce(laidOut, { type: 'ui/setPositions', positions: { R1: { x: 64, y: 32 } } }).ui.isAutoArranged).toBe(false);
        // a template dropped at a pointer position
        expect(reduce(laidOut, { type: 'template/addExisting', template: nestedTemplate, position: { x: 1, y: 2 } }).ui.isAutoArranged).toBe(false);
        // an arrangement remembered from an earlier visit
        expect(createInitialState({ rootId: 'R1', templates: [rootTemplate], ui: { positions: { R1: { x: 5, y: 5 } } } }).ui.isAutoArranged).toBe(
            false,
        );
    });

    it('leaves the place of a template linked from a property to the canvas', () => {
        let state = reduce(makeState([rootTemplate]), { type: 'ui/setPositions', positions: { R1: { x: 10, y: 20 } } });
        const [, { key }] = state.templates.R1.properties;

        state = reduce(state, { type: 'template/addExisting', template: nestedTemplate, linkFrom: { templateId: 'R1', key } });

        expect(state.templates.R2).toBeDefined();
        expect(state.ui.positions).toEqual({ R1: { x: 10, y: 20 } });
    });

    it('re-keys a new template on markSaved and resets the history', () => {
        let state = makeState([rootTemplate]);
        const draft = createEmptyTemplateDraft({ label: 'Nested', targetClass: { id: 'C2', label: 'Class C2' } });
        const [, { key }] = state.templates.R1.properties;
        state = reduce(state, { type: 'template/createNew', draft, position: { x: 1, y: 2 }, linkFrom: { templateId: 'R1', key } });
        expect(state.templates[draft.id].isNew).toBe(true);
        expect(state.ui.selection).toEqual({ kind: 'template', id: draft.id });
        expect(selectDirtyIds(state).sort()).toEqual([draft.id].sort());

        state = reduce(state, { type: 'template/markSaved', id: 'R2', previousId: draft.id, saved: nestedTemplate });
        expect(state.templates[draft.id]).toBeUndefined();
        expect(state.templates.R2.isNew).toBe(false);
        expect(state.ui.positions.R2).toEqual({ x: 1, y: 2 });
        expect(state.ui.selection).toEqual({ kind: 'template', id: 'R2' });
        expect(state.history.past).toHaveLength(0);
        expect(selectDirtyIds(state)).toEqual([]);
    });

    it('mirrors a stored provenance change without making the template dirty, even across undo', () => {
        let state = makeState([rootTemplate]);
        state = reduce(state, { type: 'template/update', id: 'R1', patch: { description: 'changed' } });
        state = reduce(state, { type: 'template/updateProvenance', id: 'R1', observatoryId: 'obs-1', organizationId: 'org-1' });
        expect(state.templates.R1.observatories).toEqual(['obs-1']);
        expect(state.baselines.R1).toMatchObject({ observatories: ['obs-1'], organizations: ['org-1'] });

        state = reduce(state, { type: 'history/undo' });
        expect(state.templates.R1.description).toBe('');
        expect(state.templates.R1.observatories).toEqual(['obs-1']);
        expect(selectDirtyIds(state)).toEqual([]);
    });

    it('never removes the root from the canvas', () => {
        let state = reduce(makeState(), { type: 'template/removeFromCanvas', id: 'R1' });
        expect(state.templates.R1).toBeDefined();

        state = reduce(state, { type: 'template/removeFromCanvas', id: 'R2' });
        expect(state.templates.R2).toBeUndefined();
    });

    it('reveals the inspector whenever something is selected', () => {
        let state = makeState();
        state = reduce(state, { type: 'ui/setInspectorOpen', value: false });
        expect(state.ui.isInspectorOpen).toBe(false);
        state = reduce(state, { type: 'ui/select', selection: { kind: 'template', id: 'R1' } });
        expect(state.ui.isInspectorOpen).toBe(true);

        state = reduce(state, { type: 'ui/setInspectorOpen', value: false });
        // selecting the same thing again still brings the panel back
        state = reduce(state, { type: 'ui/select', selection: { kind: 'template', id: 'R1' } });
        expect(state.ui.isInspectorOpen).toBe(true);
        state = reduce(state, { type: 'ui/select', selection: null });
        expect(state.ui.isInspectorOpen).toBe(true);
    });

    it('resolves the links of a template once one of its properties points at a class', () => {
        let state = makeState([rootTemplate, makeTemplate({ id: 'R3', targetClass: { _class: 'class', id: 'C3', label: 'C3' } })]);
        expect(state.ui.expandedIds).toEqual(['R1']);
        const [{ key }] = state.templates.R3.properties.length ? state.templates.R3.properties : [{ key: 'none' }];
        state = reduce(state, { type: 'property/add', templateId: 'R3', key: 'p3' });
        state = reduce(state, {
            type: 'property/setRange',
            templateId: 'R3',
            key: 'p3',
            range: { kind: 'datatype', datatype: { id: CLASSES.STRING, label: 'String' } },
        });
        expect(state.ui.expandedIds).toEqual(['R1']);
        state = reduce(state, {
            type: 'property/setRange',
            templateId: 'R3',
            key: 'p3',
            range: { kind: 'class', class: { id: CLASSES.RESOURCE, label: 'Resource' } },
        });
        expect(state.ui.expandedIds).toEqual(['R1']);
        state = reduce(state, { type: 'property/setRange', templateId: 'R3', key: 'p3', range: { kind: 'class', class: { id: 'C9', label: 'C9' } } });
        expect(state.ui.expandedIds).toEqual(['R1', 'R3']);
        expect(key).toBeDefined();
    });

    it('moves a created template that could not be reloaded to its stored id and keeps it dirty', () => {
        const draft = createEmptyTemplateDraft({ label: 'Nested', targetClass: { id: 'C9', label: 'C9' } });
        let state = reduce(makeState(), { type: 'template/createNew', draft });
        state = reduce(state, { type: 'template/markSaved', id: 'R99', previousId: draft.id });

        expect(state.templates[draft.id]).toBeUndefined();
        expect(state.templates.R99).toMatchObject({ id: 'R99', isNew: false, label: 'Nested' });
        expect(state.baselines.R99).toBeUndefined();
        expect(selectDirtyIds(state)).toEqual(['R99']);
        expect(state.ui.selection).toEqual({ kind: 'template', id: 'R99' });
    });

    describe('collapsing', () => {
        // R1 -(C2)-> R2 -(C3)-> R3; R3 is only reachable through R2
        const r2 = makeTemplate({
            ...nestedTemplate,
            properties: [...nestedTemplate.properties, makeProperty({ id: 'ps4', type: 'resource', _class: { id: 'C3', label: 'Class C3' } })],
        });
        const r3 = makeTemplate({ id: 'R3', label: 'Template R3', targetClass: { _class: 'class', id: 'C3', label: 'Class C3' } });

        it('hides a template with everything only reachable through it and keeps their classes collapsed', () => {
            let state = makeState([rootTemplate, r2, r3]);
            state = reduce(state, { type: 'ui/select', selection: { kind: 'template', id: 'R3' } });
            state = reduce(state, { type: 'template/collapse', id: 'R2' });
            expect(Object.keys(state.templates)).toEqual(['R1']);
            expect(state.ui.collapsedClassIds.sort()).toEqual(['C2', 'C3']);
            expect(state.ui.selection).toBeNull();
            // the opened template never collapses
            expect(reduce(state, { type: 'template/collapse', id: 'R1' })).toBe(state);
        });

        it('keeps what stays reachable from the opened template', () => {
            // R1 also points at C3 directly, so R3 survives the collapse of R2
            const root = makeTemplate({
                ...rootTemplate,
                properties: [...rootTemplate.properties, makeProperty({ id: 'ps5', type: 'resource', _class: { id: 'C3', label: 'Class C3' } })],
            });
            const state = reduce(makeState([root, r2, r3]), { type: 'template/collapse', id: 'R2' });
            expect(Object.keys(state.templates).sort()).toEqual(['R1', 'R3']);
            expect(state.ui.collapsedClassIds).toEqual(['C2']);
        });

        it('removing a single template from the canvas keeps its class collapsed too', () => {
            const state = reduce(makeState(), { type: 'template/removeFromCanvas', id: 'R2' });
            expect(Object.keys(state.templates)).toEqual(['R1']);
            expect(state.ui.collapsedClassIds).toEqual(['C2']);
        });

        it('keeps a restored template clean when its collapse or removal is undone', () => {
            const collapsed = reduce(makeState(), { type: 'template/collapse', id: 'R2' }, { type: 'history/undo' });
            expect(collapsed.templates.R2).toBeDefined();
            expect(selectDirtyIds(collapsed)).toEqual([]);

            const removed = reduce(makeState(), { type: 'template/removeFromCanvas', id: 'R2' }, { type: 'history/undo' });
            expect(removed.templates.R2).toBeDefined();
            expect(selectDirtyIds(removed)).toEqual([]);
        });

        it('still knows what changed in a template whose collapse is undone', () => {
            const state = reduce(
                makeState(),
                { type: 'template/update', id: 'R2', patch: { description: 'edited' } },
                { type: 'template/collapse', id: 'R2' },
                { type: 'history/undo' },
            );
            expect(selectDirtyIds(state)).toEqual(['R2']);
            expect(state.baselines.R2.description).toBe('');
        });

        it('lifts the collapse when the class is asked for again', () => {
            const collapsed = reduce(makeState([rootTemplate, r2, r3]), { type: 'template/collapse', id: 'R2' });

            expect(reduce(collapsed, { type: 'template/addExisting', template: nestedTemplate }).ui.collapsedClassIds).toEqual(['C3']);
            expect(reduce(collapsed, { type: 'ui/expandAll', value: true }).ui.collapsedClassIds).toEqual([]);
            // "load linked templates" of R1 lifts C2 (what R1 points at) but not C3
            expect(reduce(collapsed, { type: 'ui/expand', id: 'R1' }).ui.collapsedClassIds).toEqual(['C3']);
            const [property] = collapsed.templates.R1.properties;
            const retyped = reduce(collapsed, {
                type: 'property/setRange',
                templateId: 'R1',
                key: property.key,
                range: { kind: 'class', class: { id: 'C3', label: 'Class C3' } },
            });
            expect(retyped.ui.collapsedClassIds).toEqual(['C2']);
            expect(retyped.ui.expandedIds).toContain('R1');
        });
    });
});
