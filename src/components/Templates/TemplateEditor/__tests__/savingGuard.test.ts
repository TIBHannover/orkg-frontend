import { describe, expect, it, vi } from 'vitest';

import { nestedTemplate, rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { createInitialState } from '@/components/Templates/TemplateEditor/helpers/templateEditorReducer';
import { createEditorStore } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

const createStore = () => {
    const onEditWhileSaving = vi.fn();
    const store = createEditorStore({
        rootId: 'R1',
        templates: [rootTemplate, nestedTemplate],
        isCurationAllowed: false,
        isEditMode: true,
        onEditWhileSaving,
    });
    return { store, onEditWhileSaving };
};

describe('edits while a save is running', () => {
    it('are refused for every template, undo and canvas changes included, and reported once', () => {
        const { store, onEditWhileSaving } = createStore();
        store.dispatch({ type: 'template/update', id: 'R1', patch: { label: 'Renamed' } });
        store.dispatch({ type: 'ui/setSaving', ids: ['R1'] });

        expect(store.dispatch({ type: 'template/update', id: 'R1', patch: { label: 'Typed during the save' } })).toBe(false);
        expect(store.dispatch({ type: 'template/update', id: 'R2', patch: { label: 'Another template' } })).toBe(false);
        expect(store.dispatch({ type: 'history/undo' })).toBe(false);
        expect(store.dispatch({ type: 'template/collapse', id: 'R2' })).toBe(false);
        expect(store.dispatch({ type: 'editor/reset', state: createInitialState({ rootId: 'R1', templates: [rootTemplate] }) })).toBe(false);

        const { templates } = store.getSnapshot().state;
        expect(templates.R1.label).toBe('Renamed');
        expect(templates.R2).toBeDefined();
        expect(onEditWhileSaving).toHaveBeenCalledTimes(1);
    });

    it('leave the selection and the bookkeeping of the save itself alone', () => {
        const { store, onEditWhileSaving } = createStore();
        store.dispatch({ type: 'ui/setSaving', ids: ['R1'] });

        expect(store.dispatch({ type: 'ui/select', selection: { kind: 'template', id: 'R1' } })).toBe(true);
        expect(store.dispatch({ type: 'ui/setSaveError', id: 'R1', message: 'failed' })).toBe(true);
        expect(onEditWhileSaving).not.toHaveBeenCalled();
    });

    it('are accepted again once the save is over, and the next save warns again', () => {
        const { store, onEditWhileSaving } = createStore();
        store.dispatch({ type: 'ui/setSaving', ids: ['R1'] });
        store.dispatch({ type: 'template/update', id: 'R1', patch: { label: 'Refused' } });
        store.dispatch({ type: 'ui/setSaving', ids: [] });

        expect(store.dispatch({ type: 'template/update', id: 'R1', patch: { label: 'After the save' } })).toBe(true);

        store.dispatch({ type: 'ui/setSaving', ids: ['R1'] });
        store.dispatch({ type: 'template/update', id: 'R1', patch: { label: 'Refused again' } });
        expect(onEditWhileSaving).toHaveBeenCalledTimes(2);
    });
});
