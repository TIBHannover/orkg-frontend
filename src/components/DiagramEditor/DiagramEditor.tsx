'use client';

import '@xyflow/react/style.css';

import { ReactFlowProvider } from '@xyflow/react';
import { FC, useEffect } from 'react';

import NotFound from '@/app/not-found';
import DiagramWorkspace from '@/components/DiagramEditor/DiagramWorkspace/DiagramWorkspace';
import useDiagram from '@/components/DiagramEditor/hooks/useDiagram';
import EditorLoading from '@/components/Templates/TemplateEditor/EditorLoading/EditorLoading';

type DiagramEditorProps = {
    /** The id of a published diagram; without it a new diagram is created. */
    id?: string;
};

/**
 * The diagram page: a published diagram to view and edit, or a new one. It reads the browser's
 * storage and measures its nodes, so it is rendered in the browser only: use LazyDiagramEditor.
 */
const DiagramEditor: FC<DiagramEditorProps> = ({ id }) => {
    const { resource, diagram, isLoading, error } = useDiagram(id);

    // the create page names itself through its metadata
    useEffect(() => {
        if (resource) {
            document.title = `${resource.label} - Diagram - ORKG`;
        }
    }, [resource]);

    if (id && isLoading) {
        return <EditorLoading>Loading the diagram…</EditorLoading>;
    }
    if (id && (error || !resource || !diagram)) {
        return <NotFound />;
    }

    return (
        <ReactFlowProvider>
            {/* a diagram that was just published is another diagram: nothing of the edited one carries over */}
            <DiagramWorkspace key={id ?? 'new'} resource={resource} publishedDiagram={diagram} />
        </ReactFlowProvider>
    );
};

export default DiagramEditor;
