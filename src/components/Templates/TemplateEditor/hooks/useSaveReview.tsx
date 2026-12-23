import { useCallback } from 'react';

import Confirm from '@/components/Confirmation/Confirmation';
import { describeDraftChanges } from '@/components/Templates/TemplateEditor/helpers/draftChanges';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import SaveReviewList, { SaveReviewItem } from '@/components/Templates/TemplateEditor/SaveReview/SaveReviewList';
import {
    ApplyClassesCheckbox,
    applyClassesLabel,
    countOtherDescribedResources,
    useExtractSession,
} from '@/components/Templates/TemplatesFromResource/ExtractSession/ExtractSessionContext';

/**
 * Shows what a save is about to store (per dirty template: the changed fields and the added,
 * removed and changed properties) and resolves to whether the user confirmed. Nothing to save,
 * a locked template or a blocking problem skip the review: the save reports those itself.
 */
const useSaveReview = () => {
    const store = useEditorStore();
    const session = useExtractSession();

    return useCallback(async (): Promise<boolean> => {
        const { state, derived } = store.getSnapshot();
        const targets = derived.dirtyIds.filter((id) => state.templates[id]);
        const issuesOf = (id: string) => derived.issuesByTemplate[id] ?? [];
        if (
            targets.length === 0 ||
            targets.some((id) => derived.lockedIds.includes(id)) ||
            targets.some((id) => issuesOf(id).some((issue) => issue.level === 'error'))
        ) {
            return true;
        }
        const items: SaveReviewItem[] = targets.map((id) => ({
            changes: describeDraftChanges(state.templates[id], state.baselines[id]),
            warnings: issuesOf(id)
                .filter((issue) => issue.level === 'warning')
                .map((issue) => issue.message),
        }));
        const applyLabel = session
            ? (session.applyLabel ??
              applyClassesLabel(session.source.label, countOtherDescribedResources(session.source.id, session.resourcesByDraftId)))
            : null;
        return Confirm({
            title: targets.length === 1 ? 'Save this template?' : `Save ${targets.length} templates?`,
            message: (
                <>
                    <SaveReviewList items={items} />
                    {session && applyLabel && (
                        <ApplyClassesCheckbox label={applyLabel} defaultSelected={session.readApplyClasses()} onChange={session.setApplyClasses} />
                    )}
                </>
            ),
            proceedLabel: targets.length === 1 ? 'Save' : `Save ${targets.length} templates`,
            cancelLabel: 'Keep editing',
            options: { dialogClassName: 'sm:max-w-2xl' },
        });
    }, [store, session]);
};

export default useSaveReview;
