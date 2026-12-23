import { toast } from '@heroui/react';
import { chunk } from 'lodash';

import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { classUpdatesForSavedDrafts, type ResourceClassUpdate } from '@/components/Templates/TemplatesFromResource/helpers/resolveProposals';
import type { DescribedResource } from '@/components/Templates/TemplatesFromResource/helpers/types';
import { getResource, updateResource } from '@/services/backend/resources';

/** A comparison can describe hundreds of resources: they are not all written at once. */
const WRITES_AT_ONCE = 5;
const LABELS_IN_MESSAGE = 3;

/**
 * Adds the classes a resource still misses. Its classes are read here, not taken from the analysis:
 * the update replaces the whole list, so a class added since would otherwise be removed again.
 */
const addMissingClasses = async ({ resourceId, classIds }: ResourceClassUpdate) => {
    const { classes } = await getResource(resourceId);
    const missing = classIds.filter((classId) => !classes.includes(classId));
    if (missing.length > 0) {
        await updateResource(resourceId, { classes: [...classes, ...missing] });
    }
};

/** Runs the updates a few at a time; resolves to the ones that failed. */
export const applyClassUpdates = async (updates: ResourceClassUpdate[]): Promise<ResourceClassUpdate[]> => {
    const failed: ResourceClassUpdate[] = [];
    for (const batch of chunk(updates, WRITES_AT_ONCE)) {
        // eslint-disable-next-line no-await-in-loop -- a batch waits for the one before it
        const outcomes = await Promise.allSettled(batch.map(addMissingClasses));
        outcomes.forEach((outcome, index) => {
            if (outcome.status === 'rejected') {
                console.error(outcome.reason);
                failed.push(batch[index]);
            }
        });
    }
    return failed;
};

const describeFailed = (failed: ResourceClassUpdate[]): string => {
    const labels = failed.slice(0, LABELS_IN_MESSAGE).map((update) => update.label);
    const others = failed.length - labels.length;
    return others > 0 ? `${labels.join(', ')} and ${others} more` : labels.join(', ');
};

/** The page moves on after a save, so the retry is offered by the message itself and the message stays until it is closed. */
const reportFailed = (failed: ResourceClassUpdate[]) => {
    if (failed.length === 0) {
        return;
    }
    toast.warning(`Could not apply the templates to ${describeFailed(failed)}`, {
        timeout: 0,
        actionProps: {
            children: 'Try again',
            onPress: () => {
                applyClassUpdates(failed).then(reportFailed);
            },
        },
    });
};

/**
 * Adds each saved draft's final target class to the resources it describes, when they do not
 * already have it. A failure is reported, can be retried from its message and does not undo the save.
 */
const applyExtractedClasses = async ({
    resourcesByDraftId,
    saved,
    templates,
}: {
    resourcesByDraftId: Record<string, DescribedResource[]>;
    /** `idMap`: draft id → stored id over every save of the page; `savedIds`: what this save stored. */
    saved: { idMap: Record<string, string>; savedIds: string[] };
    templates: Record<string, TemplateDraft>;
}) => {
    const updates = classUpdatesForSavedDrafts(resourcesByDraftId, saved, (savedId) => templates[savedId]?.targetClass?.id);
    reportFailed(await applyClassUpdates(updates));
};

export default applyExtractedClasses;
