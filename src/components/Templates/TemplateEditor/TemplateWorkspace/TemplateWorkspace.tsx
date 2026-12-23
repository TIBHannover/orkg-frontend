'use client';

import '@xyflow/react/style.css';

import { ReactFlowProvider } from '@xyflow/react';
import { FC, useCallback, useMemo, useRef, useState } from 'react';

import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary';
import CanvasToolbar from '@/components/Templates/TemplateEditor/CanvasToolbar/CanvasToolbar';
import EditorTour from '@/components/Templates/TemplateEditor/EditorTour/EditorTour';
import ExistingTemplateDialog from '@/components/Templates/TemplateEditor/ExistingTemplateDialog/ExistingTemplateDialog';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorShortcuts from '@/components/Templates/TemplateEditor/hooks/useEditorShortcuts';
import useLeaveGuard from '@/components/Templates/TemplateEditor/hooks/useLeaveGuard';
import Inspector from '@/components/Templates/TemplateEditor/Inspector/Inspector';
import NewTemplateDialog from '@/components/Templates/TemplateEditor/NewTemplateDialog/NewTemplateDialog';
import RestoredDraftBanner from '@/components/Templates/TemplateEditor/RestoredDraftBanner/RestoredDraftBanner';
import TemplateCanvas from '@/components/Templates/TemplateEditor/TemplateCanvas/TemplateCanvas';
import { CanvasDialogs, CanvasDialogsContext, LinkDialogOptions } from '@/components/Templates/TemplateEditor/TemplateWorkspace/CanvasDialogsContext';
import useFirstVisitTour from '@/components/Tour/useFirstVisitTour/useFirstVisitTour';
import { TEMPLATE_EDITOR_TOUR_SEEN_KEY } from '@/constants/localStorageKeys';

type OpenDialog = { kind: 'new' | 'existing'; options: LinkDialogOptions } | null;

type TemplateWorkspaceProps = {
    /** Shown as the Back link at the start of the toolbar (full-page editor). */
    backHref?: string;
    backLabel?: string;
    /**
     * The workspace sits inside a scrolling page (the Diagram tab): no toolbar, no inspector and
     * no editing — just the diagram, fitted, with the wheel scrolling the page and the shortcuts
     * only answering keys pressed inside the workspace.
     */
    isEmbedded?: boolean;
};

/**
 * The diagram editor: canvas and inspector under a toolbar, filling its container. Reads and
 * writes the drafts of the TemplateEditorProvider, so the Overview tab and the canvas always
 * show the same state.
 */
const TemplateWorkspace: FC<TemplateWorkspaceProps> = ({ backHref, backLabel, isEmbedded = false }) => {
    const { dispatch } = useEditorDispatch();
    // the inspector's visibility lives in the store: selecting anything on the canvas re-opens it
    const isInspectorOpen = useEditorSelector(({ state }) => state.ui.isInspectorOpen);
    const [dialog, setDialog] = useState<OpenDialog>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const dialogs = useMemo<CanvasDialogs>(
        () => ({
            openNewTemplateDialog: (options = {}) => setDialog({ kind: 'new', options }),
            openExistingTemplateDialog: (options = {}) => setDialog({ kind: 'existing', options }),
        }),
        [],
    );

    const closeDialog = useCallback(() => setDialog(null), []);
    const setInspectorOpen = useCallback((value: boolean) => dispatch({ type: 'ui/setInspectorOpen', value }), [dispatch]);

    useEditorShortcuts({ scopeRef: isEmbedded ? containerRef : undefined, hasInspector: !isEmbedded });
    // in the embedded workspace nothing can be edited, so the guard never has anything to guard
    useLeaveGuard();

    // the tour starts once the root template is on the canvas (Joyride polls for each step's target)
    const rootReady = useEditorSelector(({ state }) => !!state.templates[state.rootId]);
    const tour = useFirstVisitTour(TEMPLATE_EDITOR_TOUR_SEEN_KEY);

    return (
        <CanvasDialogsContext.Provider value={dialogs}>
            <div
                ref={containerRef}
                // focusable, so a click on the canvas focuses the workspace and its scoped shortcuts hear the keys
                tabIndex={isEmbedded ? -1 : undefined}
                className="flex h-full min-h-0 flex-col bg-(--canvas-background) outline-none"
                data-testid="template-workspace"
            >
                {!isEmbedded && (
                    <CanvasToolbar
                        showInspector={isInspectorOpen}
                        onToggleInspector={() => setInspectorOpen(!isInspectorOpen)}
                        backHref={backHref}
                        backLabel={backLabel}
                        onStartTour={tour.start}
                    />
                )}
                {!isEmbedded && <RestoredDraftBanner />}
                <div className="relative flex min-h-0 grow">
                    <div className="relative min-w-0 grow">
                        <ErrorBoundary fallback="Something went wrong while rendering the diagram.">
                            <TemplateCanvas isEmbedded={isEmbedded} />
                        </ErrorBoundary>
                    </div>
                    {!isEmbedded && isInspectorOpen && <Inspector onClose={() => setInspectorOpen(false)} />}
                </div>
            </div>
            {!isEmbedded && <EditorTour run={tour.run && rootReady} onStop={tour.stop} />}
            {dialog?.kind === 'new' && <NewTemplateDialog options={dialog.options} onClose={closeDialog} />}
            {dialog?.kind === 'existing' && <ExistingTemplateDialog options={dialog.options} onClose={closeDialog} />}
        </CanvasDialogsContext.Provider>
    );
};

const TemplateWorkspaceWithProvider: FC<TemplateWorkspaceProps> = (props) => (
    <ReactFlowProvider>
        <TemplateWorkspace {...props} />
    </ReactFlowProvider>
);

export default TemplateWorkspaceWithProvider;
