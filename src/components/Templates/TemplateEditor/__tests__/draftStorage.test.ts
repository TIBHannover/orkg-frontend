import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    clearAllDrafts,
    clearDrafts,
    DRAFTS_STORAGE_VERSION,
    draftStorageKey,
    type PersistedDrafts,
    readDrafts,
    writeDrafts,
} from '@/components/Templates/TemplateEditor/helpers/draftStorage';
import { createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';

const payload = (rootId = 'tmp-root'): Omit<PersistedDrafts, 'version'> => {
    const draft = { ...createEmptyTemplateDraft({ label: 'Paper', targetClass: null }), id: rootId };
    return {
        rootId,
        templates: { [rootId]: draft },
        baselines: {},
        ui: { positions: { [rootId]: { x: 10, y: 20 } }, expandedIds: [rootId], collapsedClassIds: ['C1'] },
    };
};

describe('draftStorage', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('rounds a payload trip', () => {
        writeDrafts('new:blank', payload());
        const restored = readDrafts('new:blank');
        expect(restored?.rootId).toBe('tmp-root');
        expect(restored?.templates['tmp-root'].label).toBe('Paper');
        expect(restored?.ui.positions['tmp-root']).toEqual({ x: 10, y: 20 });
        expect(restored?.ui.collapsedClassIds).toEqual(['C1']);
    });

    it('returns null for a missing, unreadable or foreign-version entry', () => {
        expect(readDrafts('nothing')).toBeNull();

        window.localStorage.setItem(draftStorageKey('broken'), '{not json');
        expect(readDrafts('broken')).toBeNull();

        window.localStorage.setItem(draftStorageKey('old'), JSON.stringify({ ...payload(), version: DRAFTS_STORAGE_VERSION + 1 }));
        expect(readDrafts('old')).toBeNull();
    });

    it('returns null when the payload has no root draft', () => {
        window.localStorage.setItem(draftStorageKey('empty'), JSON.stringify({ ...payload(), templates: {}, version: DRAFTS_STORAGE_VERSION }));
        expect(readDrafts('empty')).toBeNull();
    });

    it('returns null for a payload that is not shaped like drafts, so it cannot take the editor down', () => {
        const store = (scope: string, value: unknown) =>
            window.localStorage.setItem(
                draftStorageKey(scope),
                JSON.stringify({ ...payload(), version: DRAFTS_STORAGE_VERSION, ...(value as object) }),
            );
        const draft = payload().templates['tmp-root'];

        // an older draft shape: no `relations`, which the inspector reads without asking
        store('no-relations', { templates: { 'tmp-root': { ...draft, relations: undefined } } });
        expect(readDrafts('no-relations')).toBeNull();

        store('bad-property', { templates: { 'tmp-root': { ...draft, properties: [{ key: 'a', range: { kind: 'unknown' } }] } } });
        expect(readDrafts('bad-property')).toBeNull();

        store('bad-baseline', { baselines: { R1: { id: 'R1' } } });
        expect(readDrafts('bad-baseline')).toBeNull();

        store('bad-positions', { ui: { positions: { 'tmp-root': 'left' } } });
        expect(readDrafts('bad-positions')).toBeNull();
    });

    it('keeps whether the arrangement was automatic, and reads a payload from before that was parked', () => {
        const { ui, ...rest } = payload();
        writeDrafts('auto', { ...rest, ui: { ...ui, isAutoArranged: true } });
        expect(readDrafts('auto')?.ui.isAutoArranged).toBe(true);

        writeDrafts('before', { ...rest, ui });
        expect(readDrafts('before')).not.toBeNull();
        expect(readDrafts('before')?.ui.isAutoArranged).toBeUndefined();
    });

    it('reads back a draft with pending classes, a pending parent and an imported class', () => {
        const base = payload();
        const parent = { id: 'tmp-class-1', label: 'Parent', pending: { kind: 'class' as const, description: '', uri: null, parentClass: null } };
        const child = { id: 'tmp-class-2', label: 'Child', pending: { kind: 'class' as const, parentClass: parent } };
        const imported = {
            id: 'tmp-class-3',
            label: 'assay',
            uri: 'http://example.org/assay',
            pending: { kind: 'class' as const, uri: 'http://example.org/assay', ontology: 'OBI' },
        };
        const draft = {
            ...base.templates['tmp-root'],
            targetClass: child,
            properties: [
                {
                    key: 'k',
                    path: { id: 'P1', label: 'p', _class: 'predicate' },
                    placeholder: '',
                    description: '',
                    minCount: 0,
                    maxCount: null,
                    range: { kind: 'class' as const, class: imported },
                    pattern: '',
                    minInclusive: '',
                    maxInclusive: '',
                },
            ],
        };
        writeDrafts('pending', { ...base, templates: { 'tmp-root': draft } });
        expect(readDrafts('pending')?.templates['tmp-root']).toEqual(draft);
    });

    it('drops the scope instead of throwing when the quota is full', () => {
        writeDrafts('full', payload());
        const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('quota', 'QuotaExceededError');
        });
        expect(() => writeDrafts('full', payload())).not.toThrow();
        setItem.mockRestore();
        expect(readDrafts('full')).toBeNull();
    });

    it('clears one scope and every scope', () => {
        writeDrafts('a', payload('tmp-a'));
        writeDrafts('b', payload('tmp-b'));

        clearDrafts('a');
        expect(readDrafts('a')).toBeNull();
        expect(readDrafts('b')).not.toBeNull();

        window.localStorage.setItem('unrelated', 'keep me');
        clearAllDrafts();
        expect(readDrafts('b')).toBeNull();
        expect(window.localStorage.getItem('unrelated')).toBe('keep me');
    });
});
