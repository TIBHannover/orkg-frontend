import { useContext } from 'react';

import { TemplateEditorStoreContext } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/context';
import type { EditorStore } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

/** The editor store itself (stable): `dispatch`, and `getSnapshot` for reads that need not subscribe. */
const useEditorStore = (): EditorStore => {
    const store = useContext(TemplateEditorStoreContext);
    if (!store) {
        throw new Error('useEditorStore must be used inside a TemplateEditorProvider');
    }
    return store;
};

export default useEditorStore;
