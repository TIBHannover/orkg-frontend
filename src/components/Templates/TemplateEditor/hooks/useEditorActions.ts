import { useCallback } from 'react';

import { useAfterSave } from '@/components/Templates/TemplateEditor/hooks/afterSave';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import useSaveReview from '@/components/Templates/TemplateEditor/hooks/useSaveReview';
import useSaveTemplates, { emptySaveResult, SaveResult } from '@/components/Templates/TemplateEditor/hooks/useSaveTemplates';

/** The Save behaviour shared by the canvas toolbar and the Ctrl+S shortcut. */
const useEditorActions = () => {
    const store = useEditorStore();
    const { save: persist, isSaving, dirtyIds } = useSaveTemplates();
    const reviewChanges = useSaveReview();
    const afterSave = useAfterSave();

    /**
     * Lets the user check what is about to be stored, then saves every dirty template; the editor stays open.
     * Resolves to the save result: `ok` is false when the user keeps editing or a draft fails.
     * A page that passed `AfterSaveProvider` hears about every confirmed save that stored something, also when
     * other drafts of the same save failed.
     */
    const save = useCallback(async (): Promise<SaveResult> => {
        // a save is already running: no second review dialog behind it
        if (store.getSnapshot().state.ui.savingIds.length > 0) {
            return emptySaveResult(false);
        }
        if (!(await reviewChanges())) {
            return emptySaveResult(false);
        }
        const result = await persist();
        // `idMap` names every draft that reached the backend, the ones that could not be read back included
        if (Object.keys(result.idMap).length > 0 && afterSave) {
            await afterSave(result);
        }
        return result;
    }, [afterSave, persist, reviewChanges, store]);

    return {
        save,
        isSaving,
        dirtyIds,
        saveLabel: dirtyIds.length > 1 ? `Save all (${dirtyIds.length})` : 'Save',
    };
};

export default useEditorActions;
