import { describe, expect, it } from 'vitest';

import {
    collectPendingEntities,
    createPendingRef,
    describePending,
    findPendingByLabel,
    isImportedClass,
    isPendingRef,
    pendingClassFromExternal,
    replacePendingIds,
    toEntityOption,
} from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import {
    createEmptyPropertyShapeDraft,
    createEmptyTemplateDraft,
    isTemporaryId,
} from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';

const pendingClass = createPendingRef('class', { label: ' Measurement ', description: ' A measurement ', uri: ' https://example.org/M ' });
const pendingPredicate = createPendingRef('predicate', { label: 'has unit', description: 'The unit' });
const pendingSubclass = createPendingRef('class', { label: 'Length', parentClass: pendingClass });

const draftWith = () => {
    const draft = createEmptyTemplateDraft({ label: 'Measurement', targetClass: pendingClass });
    return {
        ...draft,
        properties: [
            createEmptyPropertyShapeDraft({ key: 'a', path: pendingPredicate, range: { kind: 'class', class: pendingSubclass } }),
            createEmptyPropertyShapeDraft({
                key: 'b',
                path: { id: 'P1', label: 'existing' },
                range: { kind: 'datatype', datatype: { id: CLASSES.STRING, label: 'String' } },
            }),
            createEmptyPropertyShapeDraft({ key: 'c', path: pendingPredicate, range: { kind: 'class', class: pendingClass } }),
        ],
    };
};

describe('pendingEntities', () => {
    it('creates pending refs with a kind-specific temporary id and the trimmed dialog values', () => {
        expect(pendingClass.id).toMatch(/^tmp-class-/);
        expect(isTemporaryId(pendingClass.id)).toBe(true);
        expect(pendingClass).toMatchObject({
            label: 'Measurement',
            _class: ENTITIES.CLASS,
            uri: 'https://example.org/M',
            pending: { kind: 'class', description: 'A measurement', uri: 'https://example.org/M', parentClass: null },
        });
        expect(pendingPredicate.id).toMatch(/^tmp-predicate-/);
        expect(pendingPredicate).toMatchObject({
            label: 'has unit',
            _class: ENTITIES.PREDICATE,
            pending: { kind: 'predicate', description: 'The unit' },
        });
        expect(pendingPredicate.pending).not.toHaveProperty('parentClass');
        expect(createPendingRef('class', { label: 'x' }).id).not.toBe(createPendingRef('class', { label: 'x' }).id);
        expect(isPendingRef(pendingClass)).toBe(true);
        expect(isPendingRef({ id: 'C1', label: 'C1' })).toBe(false);
    });

    it('collects the pending refs of target classes, paths, class ranges and pending parents, once each', () => {
        const other = createEmptyTemplateDraft({ label: 'Other', targetClass: { id: 'C1', label: 'C1' } });
        other.properties = [createEmptyPropertyShapeDraft({ key: 'd', path: pendingPredicate })];
        const collected = collectPendingEntities([draftWith(), other]);
        expect(collected.map((entity) => entity.id)).toEqual([pendingClass.id, pendingPredicate.id, pendingSubclass.id]);
    });

    it('finds a pending entity by its trimmed label', () => {
        expect(findPendingByLabel([pendingClass, pendingSubclass], '  Length ')).toBe(pendingSubclass);
        expect(findPendingByLabel([pendingClass], 'measurement')).toBeUndefined();
        expect(findPendingByLabel([pendingClass], '  ')).toBeUndefined();
    });

    it('offers a pending ref as an option without a backend link', () => {
        expect(toEntityOption(pendingClass)).toMatchObject({ id: pendingClass.id, hideLink: true, description: 'A measurement' });
        expect(toEntityOption(pendingSubclass).description).toMatch(/created when you save/);
        expect(toEntityOption({ id: 'C1', label: 'C1' })).toEqual({ id: 'C1', label: 'C1' });
    });

    it('turns an option of an external ontology into a class that Save imports, once per uri', () => {
        const uri = 'http://purl.obolibrary.org/obo/OBI_0000070';
        const assay = pendingClassFromExternal([], { label: 'assay', uri, ontology: 'OBI' });

        expect(assay).toMatchObject({ label: 'assay', uri, _class: ENTITIES.CLASS, pending: { kind: 'class', uri, ontology: 'OBI' } });
        expect(isTemporaryId(assay!.id)).toBe(true);
        expect(isImportedClass(assay!)).toBe(true);
        expect(describePending(assay!)).toBe('Class of OBI, imported when you save');
        // picked a second time: the class already in the drafts, not a second import
        expect(pendingClassFromExternal([pendingClass, assay!], { label: 'Assay', uri, ontology: 'OBI' })).toBe(assay);
        // nothing to import it by
        expect(pendingClassFromExternal([], { label: 'assay', ontology: 'OBI' })).toBeNull();
        expect(pendingClassFromExternal([], { label: 'assay', uri })).toBeNull();
        // a class typed into the picker is created, not imported, even with a uri
        expect(isImportedClass(pendingClass)).toBe(false);
        expect(describePending(pendingPredicate)).toBe('The unit');
        expect(describePending(pendingSubclass)).toBe('New class, created when you save');
    });

    it('swaps temporary ids for the created ones everywhere and clears the pending payload', () => {
        const draft = draftWith();
        const resolved = replacePendingIds(draft, { [pendingClass.id]: 'C10', [pendingPredicate.id]: 'P10', [pendingSubclass.id]: 'C11' });

        expect(resolved.targetClass).toEqual({ id: 'C10', label: 'Measurement', _class: ENTITIES.CLASS, uri: 'https://example.org/M' });
        expect(resolved.properties[0].path).toEqual({ id: 'P10', label: 'has unit', _class: ENTITIES.PREDICATE });
        expect(resolved.properties[0].range).toEqual({ kind: 'class', class: { id: 'C11', label: 'Length', _class: ENTITIES.CLASS } });
        expect(resolved.properties[2].range).toEqual({ kind: 'class', class: expect.objectContaining({ id: 'C10' }) });
        // untouched properties keep their identity
        expect(resolved.properties[1]).toBe(draft.properties[1]);
        expect(collectPendingEntities([resolved])).toEqual([]);
    });

    it('points the formatted label at the created predicate', () => {
        const draft = { ...draftWith(), hasLabelFormat: true, formattedLabel: `{${pendingPredicate.id}} of {P1}` };
        expect(replacePendingIds(draft, { [pendingPredicate.id]: 'P10' }).formattedLabel).toBe('{P10} of {P1}');
    });

    it('resolves the parent of a class that stays pending, and returns the same draft when nothing applies', () => {
        const draft = draftWith();
        const partly = replacePendingIds(draft, { [pendingClass.id]: 'C10' });
        const subclass = partly.properties[0].range.kind === 'class' ? partly.properties[0].range.class : null;
        expect(subclass?.id).toBe(pendingSubclass.id);
        expect(subclass?.pending?.parentClass).toEqual(expect.objectContaining({ id: 'C10' }));
        expect(subclass?.pending?.parentClass).not.toHaveProperty('pending');
        // the predicate was not created: it stays pending
        expect(isPendingRef(partly.properties[0].path)).toBe(true);

        expect(replacePendingIds(draft, {})).toBe(draft);
        expect(replacePendingIds(draft, { 'tmp-class-unknown': 'C99' })).toBe(draft);
    });
});
