import { createContext } from 'react';

import type { DiagramDialog } from '@/components/DiagramEditor/helpers/types';

export type DiagramEditorContextValue = {
    /** Whether the diagram can be changed: always for a new diagram, on request for a published one. */
    isEditing: boolean;
    openDialog: (dialog: DiagramDialog) => void;
};

export const DiagramEditorContext = createContext<DiagramEditorContextValue | null>(null);

/** The id of the group a dragged node would be dropped into; `null` when nothing is dragged over a group. */
export const DropTargetContext = createContext<string | null>(null);
