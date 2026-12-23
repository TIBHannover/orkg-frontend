'use client';

import dynamic from 'next/dynamic';
import { FC } from 'react';

import useDiagram from '@/components/DiagramEditor/hooks/useDiagram';
import EditorLoading from '@/components/Templates/TemplateEditor/EditorLoading/EditorLoading';

// React Flow is loaded with the diagram pages only, and the editor is not rendered on the server:
// it starts from the draft parked in the browser
const DiagramEditor = dynamic(() => import('@/components/DiagramEditor/DiagramEditor'), {
    ssr: false,
    loading: () => <EditorLoading>Loading the diagram…</EditorLoading>,
});

type LazyDiagramEditorProps = {
    /** The id of a published diagram; without it a new diagram is created. */
    id?: string;
};

const LazyDiagramEditor: FC<LazyDiagramEditorProps> = ({ id }) => {
    // the diagram is requested while the editor is still downloading; the editor then finds it in the SWR cache
    useDiagram(id);

    return <DiagramEditor id={id} />;
};

export default LazyDiagramEditor;
