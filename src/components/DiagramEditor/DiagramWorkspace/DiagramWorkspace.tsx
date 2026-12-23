import { Alert } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { FC, useState } from 'react';

import Confirm from '@/components/Confirmation/Confirmation';
import { DiagramEditorContext, type DiagramEditorContextValue } from '@/components/DiagramEditor/context/DiagramEditorContext';
import DiagramCanvas from '@/components/DiagramEditor/DiagramCanvas/DiagramCanvas';
import DiagramDialogs from '@/components/DiagramEditor/DiagramDialogs/DiagramDialogs';
import DiagramTitleBar from '@/components/DiagramEditor/DiagramTitleBar/DiagramTitleBar';
import { clearDraft, EMPTY_DIAGRAM, readDraft } from '@/components/DiagramEditor/helpers/diagramStorage';
import type { Diagram, DiagramDialog } from '@/components/DiagramEditor/helpers/types';
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary';
import useConfirmDiscardChanges from '@/components/Form/hooks/useConfirmDiscardChanges';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import type { Resource } from '@/services/backend/types';

type DiagramWorkspaceProps = {
    /** The published diagram; both are undefined for a new diagram. */
    resource?: Resource;
    publishedDiagram?: Diagram;
};

/**
 * The diagram page inside the ReactFlowProvider: title bar, canvas and dialogs. A published
 * diagram is shown read-only until the user starts editing; a new diagram is always edited and is
 * parked in the browser until it is published or reset.
 */
const DiagramWorkspace: FC<DiagramWorkspaceProps> = ({ resource, publishedDiagram }) => {
    const router = useRouter();
    const isNew = !resource;
    // read once: the workspace only renders in the browser (see LazyDiagramEditor)
    const [restoredDraft, setRestoredDraft] = useState(() => (isNew ? readDraft() : null));
    // the canvas keeps its own state: a new revision mounts it again with the diagram it starts from
    const [revision, setRevision] = useState(0);
    const [isEditing, setIsEditing] = useState(isNew);
    const [hasChanges, setHasChanges] = useState(false);
    const [isPublished, setIsPublished] = useState(false);
    const [dialog, setDialog] = useState<DiagramDialog | null>(null);

    const editor: DiagramEditorContextValue = { isEditing, openDialog: setDialog };

    const remountCanvas = () => {
        setRevision((current) => current + 1);
        setHasChanges(false);
    };

    const { requestClose: handleStopEditing } = useConfirmDiscardChanges({
        isDirty: hasChanges,
        message: 'The changes you made to this diagram will be lost.',
        onClose: () => {
            if (hasChanges) {
                remountCanvas();
            }
            setIsEditing(false);
        },
    });

    const handleReset = async () => {
        const isConfirmed = await Confirm({ title: 'Are you sure?', message: 'Are you sure you want to clear this diagram?' });
        if (isConfirmed) {
            clearDraft();
            setRestoredDraft(null);
            remountCanvas();
        }
    };

    const handleSaved = (id: string) => {
        // from here on the canvas must not park the diagram again while the published one loads
        setIsPublished(true);
        if (isNew) {
            clearDraft();
        }
        setDialog(null);
        router.push(reverse(ROUTES.DIAGRAM, { id }));
    };

    return (
        <DiagramEditorContext.Provider value={editor}>
            <DiagramTitleBar resource={resource} onStartEditing={() => setIsEditing(true)} onStopEditing={handleStopEditing} onReset={handleReset} />
            <div className="mx-auto max-w-container px-3">
                {restoredDraft && (
                    <Alert status="accent" className="mb-3">
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Description>
                                This diagram is loaded from your browser storage. If you want to remove it, click <i>Reset</i>.
                            </Alert.Description>
                        </Alert.Content>
                    </Alert>
                )}
                <div className="box h-[75vh] min-h-[500px] overflow-hidden rounded">
                    <ErrorBoundary fallback="Something went wrong while rendering the diagram.">
                        <DiagramCanvas
                            key={revision}
                            initialDiagram={publishedDiagram ?? restoredDraft ?? EMPTY_DIAGRAM}
                            persistDraft={isNew && !isPublished}
                            isDialogOpen={dialog !== null}
                            onChange={() => setHasChanges(true)}
                        />
                    </ErrorBoundary>
                </div>
            </div>
            <DiagramDialogs dialog={dialog} onClose={() => setDialog(null)} resource={resource} onSaved={handleSaved} />
        </DiagramEditorContext.Provider>
    );
};

export default DiagramWorkspace;
