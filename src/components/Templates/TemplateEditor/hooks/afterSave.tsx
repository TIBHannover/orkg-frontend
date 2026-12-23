'use client';

import { createContext, FC, ReactNode, useContext } from 'react';

import type { SaveResult } from '@/components/Templates/TemplateEditor/hooks/useSaveTemplates';

/**
 * Runs after a confirmed save that stored at least one template; `result.ok` is false when other drafts of
 * that save failed. The new-template page classifies and redirects here.
 */
export type AfterSave = (result: SaveResult) => Promise<void> | void;

const AfterSaveContext = createContext<AfterSave | null>(null);

export const useAfterSave = () => useContext(AfterSaveContext);

type AfterSaveProviderProps = {
    onSaved: AfterSave;
    children: ReactNode;
};

const AfterSaveProvider: FC<AfterSaveProviderProps> = ({ onSaved, children }) => (
    <AfterSaveContext.Provider value={onSaved}>{children}</AfterSaveContext.Provider>
);

export default AfterSaveProvider;
