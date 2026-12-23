import { describe, expect, it, vi } from 'vitest';

import { makeProperty, makeTemplate, rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { createEditorStore } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';
import { CLASSES, PROTECTED_TEMPLATE_CLASSES } from '@/constants/graphSettings';

const paperTemplate = makeTemplate({
    id: 'R9',
    label: 'Paper template',
    targetClass: { _class: 'class', id: CLASSES.PAPER, label: 'Paper' },
    properties: [makeProperty({ id: 'ps1', type: 'string_literal', datatype: { _class: 'class', id: CLASSES.STRING, label: 'String' } })],
});

const createStore = (isCurationAllowed: boolean) => {
    const onLockedEdit = vi.fn();
    const store = createEditorStore({
        rootId: 'R9',
        templates: [paperTemplate, rootTemplate],
        isCurationAllowed,
        isEditMode: true,
        onLockedEdit,
    });
    return { store, onLockedEdit };
};

describe('system templates', () => {
    it('refuse edits from everyone but curators, and report them', () => {
        const { store, onLockedEdit } = createStore(false);

        expect(store.getSnapshot().derived.lockedIds).toEqual(['R9']);
        expect(store.dispatch({ type: 'template/update', id: 'R9', patch: { label: 'Renamed' } })).toBe(false);
        expect(store.getSnapshot().state.templates.R9.label).toBe('Paper template');
        expect(onLockedEdit).toHaveBeenCalledTimes(1);
    });

    it('leave the other templates and the selection editable', () => {
        const { store, onLockedEdit } = createStore(false);

        expect(store.dispatch({ type: 'template/update', id: rootTemplate.id, patch: { label: 'Renamed' } })).toBe(true);
        expect(store.dispatch({ type: 'ui/select', selection: { kind: 'template', id: 'R9' } })).toBe(true);
        expect(onLockedEdit).not.toHaveBeenCalled();
    });

    it('also lock the templates of the protected template classes', () => {
        const leaderboardTemplate = makeTemplate({
            id: 'R107801',
            label: 'Leaderboard',
            targetClass: { _class: 'class', id: PROTECTED_TEMPLATE_CLASSES.LEADERBOARD, label: 'Leaderboard' },
        });
        const onLockedEdit = vi.fn();
        const store = createEditorStore({
            rootId: 'R107801',
            templates: [leaderboardTemplate],
            isCurationAllowed: false,
            isEditMode: true,
            onLockedEdit,
        });

        expect(store.getSnapshot().derived.lockedIds).toEqual(['R107801']);
        expect(store.dispatch({ type: 'template/update', id: 'R107801', patch: { label: 'Renamed' } })).toBe(false);
        expect(onLockedEdit).toHaveBeenCalledTimes(1);
    });

    it('can be edited by curators', () => {
        const { store, onLockedEdit } = createStore(true);

        expect(store.getSnapshot().derived.lockedIds).toEqual([]);
        expect(store.dispatch({ type: 'template/update', id: 'R9', patch: { label: 'Renamed' } })).toBe(true);
        expect(store.getSnapshot().state.templates.R9.label).toBe('Renamed');
        expect(onLockedEdit).not.toHaveBeenCalled();
    });

    it('unlock when the user turns out to be a curator', () => {
        const { store } = createStore(false);
        store.setFlags({ isCurationAllowed: true });

        expect(store.dispatch({ type: 'template/update', id: 'R9', patch: { label: 'Renamed' } })).toBe(true);
    });
});
