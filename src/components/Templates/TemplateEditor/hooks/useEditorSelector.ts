import { useSyncExternalStore } from 'react';

import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import type { EditorSnapshot, EditorStore } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

export const useStoreSelector = <T>(store: EditorStore, selector: (snapshot: EditorSnapshot) => T): T =>
    useSyncExternalStore(
        store.subscribe,
        () => selector(store.getSnapshot()),
        () => selector(store.getSnapshot()),
    );

/**
 * Reads one slice of the editor store; the component re-renders only when the selected value
 * changes (compared with Object.is), so select a draft, a property or a primitive — never a value
 * built on the fly.
 */
const useEditorSelector = <T>(selector: (snapshot: EditorSnapshot) => T): T => useStoreSelector(useEditorStore(), selector);

export default useEditorSelector;
