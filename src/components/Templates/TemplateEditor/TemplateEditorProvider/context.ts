import { createContext, Dispatch, SetStateAction } from 'react';
import { KeyedMutator } from 'swr';

import type { EditorStore } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';
import type { Template } from '@/services/backend/types';

export const TemplateEditorStoreContext = createContext<EditorStore | null>(null);

/** How the lookup of the template of a class the canvas is missing is going. */
export type ClassLookupStatus = 'loading' | 'found' | 'none';

export type TemplateEditorStatus = {
    isLoadingRoot: boolean;
    rootError: unknown;
    reloadRoot: KeyedMutator<Template>;
    /** Per pending class of the graph: whether its template is still being looked up, or there is none. */
    classLookups: Record<string, ClassLookupStatus>;
    /** Reports the pending-class lookups; in `manual` graph mode the Diagram tab's resolver drives it. */
    setClassLookups: Dispatch<SetStateAction<Record<string, ClassLookupStatus>>>;
    /** This editor parks its unsaved drafts in the browser (it was given a `draftScope`). */
    isPersisted: boolean;
    /** The drafts on the canvas were restored from the browser storage instead of loaded or seeded. */
    isRestored: boolean;
    /** Drops the parked drafts of this editor and starts over from the draft the page seeds. */
    resetDrafts: () => void;
};

export const TemplateEditorStatusContext = createContext<TemplateEditorStatus | null>(null);
