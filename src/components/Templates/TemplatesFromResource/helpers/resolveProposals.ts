import type { DescribedResource } from '@/components/Templates/TemplatesFromResource/helpers/types';

/** The classes one resource should get. `classIds` are only the ones to add: the write reads the resource's own classes when it runs. */
export type ResourceClassUpdate = { resourceId: string; label: string; classIds: string[] };

type DraftClassification = {
    /** The template's target class after pending ids were resolved, or null when it has none. */
    targetClassId: string | null | undefined;
    resources: DescribedResource[];
};

/**
 * The described resources that did not carry the target class when they were analysed, with that class to add.
 * One entry per resource per draft; `mergeResourceClassUpdates` folds several classes for one resource.
 */
const resourcesToClassify = (drafts: DraftClassification[]): ResourceClassUpdate[] =>
    drafts.flatMap(({ targetClassId, resources }) => {
        if (!targetClassId) {
            return [];
        }
        return resources
            .filter((resource) => !resource.classes.includes(targetClassId))
            .map((resource) => ({ resourceId: resource.id, label: resource.label, classIds: [targetClassId] }));
    });

/** One update per resource when several drafts describe it, so the class lists are not written over each other. */
const mergeResourceClassUpdates = (updates: ResourceClassUpdate[]): ResourceClassUpdate[] => {
    const merged = new Map<string, ResourceClassUpdate>();
    updates.forEach((update) => {
        const current = merged.get(update.resourceId);
        merged.set(update.resourceId, { ...update, classIds: [...new Set([...(current?.classIds ?? []), ...update.classIds])] });
    });
    return [...merged.values()];
};

/**
 * Class updates for the drafts a save actually stored. `idMap` leads from a draft to its stored id and may
 * span several saves: a draft that failed the first time is stored by a later one. `targetClassIdOf` reads
 * the final class id (after `entities/resolve`) of a saved template id.
 */
export const classUpdatesForSavedDrafts = (
    resourcesByDraftId: Record<string, DescribedResource[]>,
    saved: { idMap: Record<string, string>; savedIds: string[] },
    targetClassIdOf: (savedTemplateId: string) => string | null | undefined,
): ResourceClassUpdate[] =>
    mergeResourceClassUpdates(
        resourcesToClassify(
            Object.entries(resourcesByDraftId).flatMap(([draftId, resources]) => {
                const savedId = saved.idMap[draftId];
                if (!savedId || !saved.savedIds.includes(savedId)) {
                    return [];
                }
                return [{ targetClassId: targetClassIdOf(savedId), resources }];
            }),
        ),
    );
