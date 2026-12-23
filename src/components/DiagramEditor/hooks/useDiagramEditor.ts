import { useContext } from 'react';

import { DiagramEditorContext } from '@/components/DiagramEditor/context/DiagramEditorContext';

/** The editing state and the dialogs of the diagram editor the component is rendered in. */
const useDiagramEditor = () => {
    const context = useContext(DiagramEditorContext);
    if (!context) {
        throw new Error('useDiagramEditor must be used inside the DiagramEditor');
    }
    return context;
};

export default useDiagramEditor;
