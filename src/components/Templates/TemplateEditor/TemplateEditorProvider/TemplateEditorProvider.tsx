'use client';

import { toast } from '@heroui/react';
import type { XYPosition } from '@xyflow/react';
import { FC, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useBeforeUnload } from 'react-use';
import useSWR from 'swr';

import useAuthentication from '@/components/hooks/useAuthentication';
import { clearDrafts, readDrafts } from '@/components/Templates/TemplateEditor/helpers/draftStorage';
import { SYSTEM_TEMPLATE_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import { createInitialState } from '@/components/Templates/TemplateEditor/helpers/templateEditorReducer';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { useStoreSelector } from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import {
    ClassLookupStatus,
    TemplateEditorStatusContext,
    TemplateEditorStoreContext,
} from '@/components/Templates/TemplateEditor/TemplateEditorProvider/context';
import DraftPersistence from '@/components/Templates/TemplateEditor/TemplateEditorProvider/DraftPersistence';
import { createEditorStore, selectIsDirty } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';
import GraphResolver from '@/components/Templates/TemplateEditor/TemplateEditorProvider/GraphResolver';
import useIsEditMode from '@/components/Utils/hooks/useIsEditMode';
import { TEMPLATE_EDITOR_POSITIONS_KEY } from '@/constants/localStorageKeys';
import { getTemplate, templatesUrl } from '@/services/backend/templates';
import type { Template } from '@/services/backend/types';
import { asyncLocalStorage } from '@/utilsTyped';

type TemplateEditorProviderProps = {
    rootId: string;
    children: ReactNode;
    /** Pre-hydrated templates (stories and tests). Skips the root fetch. */
    initialTemplates?: Template[];
    /**
     * Unsaved drafts to open instead of fetching. The first one is the root (`rootId` must be its id).
     * They are seeded new and dirty, so Save creates them. Skips the root fetch.
     */
    initialDrafts?: TemplateDraft[];
    /**
     * How the templates behind the class ranges are resolved. `eager` (default) resolves them here,
     * whatever page is shown; `manual` defers them to the `GraphResolver` the Diagram tab
     * mounts, so the lookups only run while that tab is open.
     */
    graphResolution?: 'eager' | 'manual';
    /**
     * Parks the unsaved drafts in the browser under this key, so the user can leave the editor and
     * continue later (`DraftPersistence` does the writing). Only `/templates/new` passes one
     * (`new:<user id>:<classID|blank>`, since its root id is a fresh `tmp-` id on every mount): there the draft
     * exists nowhere else, while a draft parked for a stored template would silently shadow a backend
     * copy that may have moved on since. Left out, nothing is persisted.
     */
    draftScope?: string;
};

const positionsStorageKey = (rootId: string) => `${TEMPLATE_EDITOR_POSITIONS_KEY}.${rootId}`;

const readStoredPositions = (rootId: string): Record<string, XYPosition> => {
    if (typeof window === 'undefined') {
        return {};
    }
    try {
        const raw = window.localStorage.getItem(positionsStorageKey(rootId));
        const parsed = raw ? (JSON.parse(raw) as Record<string, XYPosition>) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
};

/**
 * Holds the editable drafts of the opened template and of the nested templates shown on the
 * canvas. Mount it keyed by the template id so navigating to another template resets the editor.
 */
const TemplateEditorProvider: FC<TemplateEditorProviderProps> = ({
    rootId,
    children,
    initialTemplates = [],
    initialDrafts = [],
    graphResolution = 'eager',
    draftScope,
}) => {
    const { isCurationAllowed } = useAuthentication();
    // read once here: every node and property row takes edit mode from the store instead of subscribing to the URL itself
    const { isEditMode } = useIsEditMode();
    // read once: a later re-render must not restore on top of the edits made since
    const [restored] = useState(() => (draftScope ? readDrafts(draftScope) : null));
    // cleared by Reset, so the banner goes with the drafts it describes
    const [isRestored, setIsRestored] = useState(!!restored);
    // the state Reset goes back to: what the page seeds, captured once so later prop identities cannot change it
    const [seedState] = useState(() => createInitialState({ rootId, templates: initialTemplates, initialDrafts }));
    const [store] = useState(() =>
        createEditorStore({
            rootId,
            templates: initialTemplates,
            initialDrafts,
            persisted: restored ?? undefined,
            // a template that does not exist yet has nothing to remember a layout for
            ui: restored ? {} : { positions: isTemporaryId(rootId) ? {} : readStoredPositions(rootId) },
            isCurationAllowed,
            isEditMode,
            onLockedEdit: () => toast.warning(SYSTEM_TEMPLATE_MESSAGE),
            onDuplicateProperty: (label) => toast.warning(`"${label}" is already a property of this template`),
            onEditWhileSaving: () => toast.warning('The template is being saved. Your last change was not applied, try again in a moment.'),
        }),
    );
    // the session (and with it the curator role) may resolve, and the page may toggle edit mode, after the store was created
    useEffect(() => store.setFlags({ isCurationAllowed, isEditMode }), [store, isCurationAllowed, isEditMode]);

    const {
        data: rootTemplate,
        isLoading: isLoadingRoot,
        error: rootError,
        mutate: reloadRoot,
    } = useSWR(
        initialTemplates.length === 0 && initialDrafts.length === 0 && rootId ? [rootId, templatesUrl, 'getTemplate'] : null,
        ([id]) => getTemplate(id),
        { shouldRetryOnError: false },
    );

    // sync the fetched root into the store; SWR still owns the request, loading and error state.
    // A restored draft is never overwritten: the user's parked edits win until they Reset.
    useEffect(() => {
        if (rootTemplate && !isRestored) {
            store.dispatch({ type: 'template/hydrate', template: rootTemplate });
        }
    }, [rootTemplate, isRestored, store]);

    // remember an arrangement made by hand, per template. An automatic layout is not stored (and replaces a
    // stored one): read back, it would count as hand-made and the diagram would never be laid out again
    const positions = useStoreSelector(store, (snapshot) => snapshot.state.ui.positions);
    const isAutoArranged = useStoreSelector(store, (snapshot) => snapshot.state.ui.isAutoArranged);
    useEffect(() => {
        if (isTemporaryId(rootId)) {
            return undefined;
        }
        const timeout = window.setTimeout(() => {
            if (isAutoArranged) {
                asyncLocalStorage.removeItem(positionsStorageKey(rootId));
            } else if (Object.keys(positions).length > 0) {
                asyncLocalStorage.setItem(positionsStorageKey(rootId), JSON.stringify(positions));
            }
        }, 300);
        return () => window.clearTimeout(timeout);
    }, [positions, isAutoArranged, rootId]);

    // warn before a hard navigation with unsaved drafts
    const hasDirtyDrafts = useStoreSelector(store, selectIsDirty);
    useBeforeUnload(hasDirtyDrafts);

    /**
     * Throws the parked drafts away and starts the editor over from the drafts the page seeds. An
     * action rather than a remount, so the fetched root, the resolved nested templates, the React
     * Flow viewport and the tour state all survive pressing Reset.
     */
    const resetDrafts = useCallback(() => {
        // refused while a save runs: the parked drafts then stay as they are
        if (!store.dispatch({ type: 'editor/reset', state: seedState })) {
            return;
        }
        if (draftScope) {
            clearDrafts(draftScope);
        }
        setIsRestored(false);
    }, [draftScope, store, seedState]);

    const [classLookups, setClassLookups] = useState<Record<string, ClassLookupStatus>>({});
    const status = useMemo(
        () => ({
            isLoadingRoot,
            rootError,
            reloadRoot,
            classLookups,
            setClassLookups,
            isPersisted: !!draftScope,
            isRestored,
            resetDrafts,
        }),
        [isLoadingRoot, rootError, reloadRoot, classLookups, draftScope, isRestored, resetDrafts],
    );

    return (
        <TemplateEditorStoreContext.Provider value={store}>
            <TemplateEditorStatusContext.Provider value={status}>
                {graphResolution === 'eager' && <GraphResolver />}
                {draftScope && <DraftPersistence scope={draftScope} isRestored={isRestored} />}
                {children}
            </TemplateEditorStatusContext.Provider>
        </TemplateEditorStoreContext.Provider>
    );
};

export default TemplateEditorProvider;
