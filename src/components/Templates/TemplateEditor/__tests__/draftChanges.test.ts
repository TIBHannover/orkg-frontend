import { describe, expect, it } from 'vitest';

import { nestedTemplate, rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { describeDraftChanges, formatCardinality } from '@/components/Templates/TemplateEditor/helpers/draftChanges';
import { createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import {
    createEmptyPropertyShapeDraft,
    createEmptyTemplateDraft,
    toTemplateDraft,
} from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { CLASSES } from '@/constants/graphSettings';

const baseline = toTemplateDraft(rootTemplate);
const edit = (patch: (draft: TemplateDraft) => TemplateDraft) => describeDraftChanges(patch(structuredClone(baseline)), baseline);

describe('describeDraftChanges', () => {
    it('reports an untouched draft as empty', () => {
        const changes = describeDraftChanges(structuredClone(baseline), baseline);
        expect(changes).toMatchObject({ id: 'R1', label: 'Template R1', isNew: false, isEmpty: true, isReordered: false });
        expect(changes.fields).toEqual([]);
        expect(changes.properties).toEqual([]);
    });

    it('lists the pending classes and properties the save creates first', () => {
        const pendingClass = createPendingRef('class', { label: 'New class', description: 'About it' });
        const pendingPredicate = createPendingRef('predicate', { label: 'new property' });
        const changes = edit((draft) => ({
            ...draft,
            targetClass: pendingClass,
            properties: draft.properties.map((property, index) => (index === 0 ? { ...property, path: pendingPredicate } : property)),
        }));
        expect(changes.newEntities).toEqual([
            { id: pendingClass.id, kind: 'class', label: 'New class', description: 'About it' },
            { id: pendingPredicate.id, kind: 'predicate', label: 'new property', description: '' },
        ]);
        expect(describeDraftChanges(structuredClone(baseline), baseline).newEntities).toEqual([]);
        expect(describeDraftChanges(createEmptyTemplateDraft({ label: 'New', targetClass: pendingClass })).newEntities).toHaveLength(1);
    });

    it('lists the template fields that reach the backend, with their previous value', () => {
        const changes = edit((draft) => ({
            ...draft,
            label: 'Renamed',
            description: 'Now described',
            targetClass: { id: 'C9', label: 'Class C9' },
            isClosed: true,
            relations: { ...draft.relations, researchFields: [{ id: 'RF1', label: 'Physics' }] },
        }));
        expect(changes.isEmpty).toBe(false);
        expect(changes.fields).toEqual([
            { field: 'Name', from: 'Template R1', to: 'Renamed' },
            { field: 'Description', from: null, to: 'Now described' },
            { field: 'Target class', from: 'Class C1', to: 'Class C9' },
            { field: 'Strict template', from: 'No', to: 'Yes' },
            { field: 'Research fields', from: null, to: 'Physics' },
        ]);
    });

    it('ignores draft state the backend never stores', () => {
        // a label format switched on but left empty is not sent (buildTemplateRequest sends null)
        const changes = edit((draft) => ({ ...draft, hasLabelFormat: true, formattedLabel: '' }));
        expect(changes.isEmpty).toBe(true);
    });

    it('shows the formatted label with property labels but compares the stored string', () => {
        const changes = edit((draft) => ({ ...draft, hasLabelFormat: true, formattedLabel: '{Pps1} of {P404}' }));
        expect(changes.fields).toEqual([{ field: 'Formatted label', from: null, to: '{path ps1} of {unknown property}' }]);
        // renaming the predicate of a property changes what the review shows, not what is stored
        const renamed = edit((draft) => ({
            ...draft,
            properties: [{ ...draft.properties[0], path: { ...draft.properties[0].path!, label: 'renamed' } }, draft.properties[1]],
        }));
        expect(renamed.fields).toEqual([]);
    });

    it('compares entity fields by id, not by label', () => {
        const changes = edit((draft) => ({ ...draft, targetClass: { id: 'C1', label: 'Class C1 (renamed elsewhere)' } }));
        expect(changes.isEmpty).toBe(true);
    });

    it('describes added, removed and changed properties matched by key', () => {
        const [stringProperty, classProperty] = baseline.properties;
        const changes = edit((draft) => ({
            ...draft,
            properties: [
                {
                    ...draft.properties[0],
                    range: { kind: 'datatype', datatype: { id: CLASSES.INTEGER, label: 'Integer' } },
                    minCount: 0,
                    maxCount: null,
                    minInclusive: '1',
                    placeholder: 'e.g. 3',
                },
                createEmptyPropertyShapeDraft({ key: 'new', path: { id: 'P9', label: 'has size' }, range: { kind: 'none' } }),
            ],
        }));
        expect(changes.properties).toEqual([
            {
                kind: 'changed',
                key: stringProperty.key,
                label: 'path ps1',
                changes: [
                    { field: 'Value type', from: 'String', to: 'Integer' },
                    { field: 'Cardinality', from: '[1..1]', to: '[0..*]' },
                    { field: 'Placeholder', from: null, to: 'e.g. 3' },
                    // the pattern only applies to strings, the bounds only to numbers
                    { field: 'Pattern', from: '^a$', to: null },
                    { field: 'Minimum value', from: null, to: '1' },
                ],
            },
            { kind: 'added', key: 'new', label: 'has size', rangeLabel: null, rangeKind: null, cardinality: '[0..*]', validationRules: null },
            {
                kind: 'removed',
                key: classProperty.key,
                label: 'path ps2',
                rangeLabel: 'Class C2',
                rangeKind: 'C',
                cardinality: '[1..1]',
                validationRules: null,
            },
        ]);
        expect(changes.isReordered).toBe(false);
    });

    it('reports a bound changed on its own as a change of the property', () => {
        const numberProperty = {
            ...baseline.properties[0],
            range: { kind: 'datatype', datatype: { id: CLASSES.DECIMAL, label: 'Decimal' } },
            pattern: '',
            minInclusive: '0',
            maxInclusive: '1',
        } satisfies PropertyShapeDraft;
        const numberBaseline = { ...baseline, properties: [numberProperty, baseline.properties[1]] };
        const withProperty = (patch: Partial<PropertyShapeDraft>) =>
            describeDraftChanges({ ...numberBaseline, properties: [{ ...numberProperty, ...patch }, baseline.properties[1]] }, numberBaseline);

        expect(withProperty({ maxInclusive: '100' }).properties).toEqual([
            { kind: 'changed', key: numberProperty.key, label: 'path ps1', changes: [{ field: 'Maximum value', from: '1', to: '100' }] },
        ]);
        expect(withProperty({ minInclusive: '' }).properties).toEqual([
            { kind: 'changed', key: numberProperty.key, label: 'path ps1', changes: [{ field: 'Minimum value', from: '0', to: null }] },
        ]);
    });

    it('summarises the validation rules of an added or removed property, as the Overview does', () => {
        const decimal = { kind: 'datatype', datatype: { id: CLASSES.DECIMAL, label: 'Decimal' } } satisfies PropertyShapeDraft['range'];
        const score = createEmptyPropertyShapeDraft({
            key: 'score',
            path: { id: 'P9', label: 'score' },
            range: decimal,
            minInclusive: '0',
            maxInclusive: '1',
        });
        const added = edit((draft) => ({ ...draft, properties: [...draft.properties, score] }));
        expect(added.properties).toEqual([
            {
                kind: 'added',
                key: 'score',
                label: 'score',
                rangeLabel: 'Decimal',
                rangeKind: 'L',
                cardinality: '[0..*]',
                validationRules: 'Between 0 and 1',
            },
        ]);

        const removed = edit((draft) => ({ ...draft, properties: [draft.properties[1]] }));
        expect(removed.properties).toMatchObject([{ kind: 'removed', label: 'path ps1', validationRules: 'Matches ^a$' }]);

        // a rule left over from another value type is not stored, so it is not listed
        const leftover = edit((draft) => ({ ...draft, properties: [...draft.properties, { ...score, pattern: '^a$', maxInclusive: '' }] }));
        expect(leftover.properties).toMatchObject([{ kind: 'added', validationRules: 'At least 0' }]);
    });

    it('reports a re-linked predicate as a change of the same property', () => {
        const changes = edit((draft) => ({
            ...draft,
            properties: [{ ...draft.properties[0], path: { id: 'P77', label: 'has title' } }, draft.properties[1]],
        }));
        expect(changes.properties).toEqual([
            {
                kind: 'changed',
                key: baseline.properties[0].key,
                label: 'has title',
                changes: [{ field: 'Property', from: 'path ps1', to: 'has title' }],
            },
        ]);
    });

    it('detects a reorder of the kept properties', () => {
        const changes = edit((draft) => ({ ...draft, properties: [draft.properties[1], draft.properties[0]] }));
        expect(changes.properties).toEqual([]);
        expect(changes.isReordered).toBe(true);
        expect(changes.isEmpty).toBe(false);
    });

    it('lists everything of a new template as added, leaving out unset defaults', () => {
        const draft = createEmptyTemplateDraft({ label: 'Brand new', targetClass: { id: 'C5', label: 'Class C5' } });
        draft.properties = toTemplateDraft(nestedTemplate).properties;
        const changes = describeDraftChanges(draft);
        expect(changes).toMatchObject({ isNew: true, label: 'Brand new', isEmpty: false, isReordered: false });
        expect(changes.fields).toEqual([
            { field: 'Name', from: null, to: 'Brand new' },
            { field: 'Target class', from: null, to: 'Class C5' },
        ]);
        expect(changes.properties).toEqual([
            {
                kind: 'added',
                key: draft.properties[0].key,
                label: 'path ps3',
                rangeLabel: 'Integer',
                rangeKind: 'L',
                cardinality: '[1..1]',
                validationRules: 'At least 0',
            },
        ]);
    });

    it('formats cardinalities', () => {
        expect(formatCardinality(null, null)).toBe('[0..*]');
        expect(formatCardinality(1, 1)).toBe('[1..1]');
    });
});
