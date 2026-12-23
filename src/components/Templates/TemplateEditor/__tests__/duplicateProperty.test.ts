import { describe, expect, it, vi } from 'vitest';

import { rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { createEditorStore } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

const createStore = () => {
    const onDuplicateProperty = vi.fn();
    const store = createEditorStore({ rootId: 'R1', templates: [rootTemplate], isCurationAllowed: false, isEditMode: true, onDuplicateProperty });
    const properties = () => store.getSnapshot().state.templates.R1.properties;
    return { store, onDuplicateProperty, properties };
};

describe('one property per predicate', () => {
    it('refuses to add a predicate the template already has and selects the property that has it', () => {
        const { store, onDuplicateProperty, properties } = createStore();
        const [first] = properties();

        expect(store.dispatch({ type: 'property/add', templateId: 'R1', key: 'again', path: { id: 'Pps1', label: 'path ps1' } })).toBe(false);
        expect(properties()).toHaveLength(2);
        expect(onDuplicateProperty).toHaveBeenCalledWith('path ps1');
        expect(store.getSnapshot().state.ui.selection).toEqual({ kind: 'property', templateId: 'R1', key: first.key });

        expect(store.dispatch({ type: 'property/add', templateId: 'R1', key: 'new', path: { id: 'P9', label: 'other' } })).toBe(true);
        expect(store.dispatch({ type: 'property/add', templateId: 'R1', key: 'blank' })).toBe(true);
        expect(properties()).toHaveLength(4);
    });

    it('refuses to give a property the predicate of another one, but lets it keep its own', () => {
        const { store, onDuplicateProperty, properties } = createStore();
        const [first, second] = properties();

        expect(store.dispatch({ type: 'property/update', templateId: 'R1', key: second.key, patch: { path: first.path } })).toBe(false);
        expect(properties()[1].path?.id).toBe('Pps2');
        expect(onDuplicateProperty).toHaveBeenCalledTimes(1);

        store.dispatch({ type: 'property/update', templateId: 'R1', key: second.key, patch: { path: second.path, description: 'same predicate' } });
        expect(properties()[1].description).toBe('same predicate');
        store.dispatch({ type: 'property/update', templateId: 'R1', key: second.key, patch: { description: 'no predicate in the edit' } });
        expect(properties()[1].description).toBe('no predicate in the edit');
        expect(onDuplicateProperty).toHaveBeenCalledTimes(1);
    });
});
