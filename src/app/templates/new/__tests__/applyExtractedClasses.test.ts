import { toast } from '@heroui/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import applyExtractedClasses, { applyClassUpdates } from '@/app/templates/new/applyExtractedClasses';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { getResource, updateResource } from '@/services/backend/resources';

vi.mock('@/services/backend/resources', () => ({
    resourcesUrl: 'resources',
    getResource: vi.fn(),
    updateResource: vi.fn(),
}));

const getResourceMock = vi.mocked(getResource);
const updateResourceMock = vi.mocked(updateResource);

/** The classes each resource has in the backend right now. */
const backendHas = (classesById: Record<string, string[]>) =>
    getResourceMock.mockImplementation(async (id) => ({ id, label: id, classes: classesById[id] ?? [] }) as Awaited<ReturnType<typeof getResource>>);

const templates = { R10: { targetClass: { id: 'C100', label: 'Evaluation' } } } as unknown as Record<string, TemplateDraft>;

describe('applyClassUpdates', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        updateResourceMock.mockResolvedValue(undefined);
    });

    it('adds the class to the classes the resource has now, not the ones read at analysis time', async () => {
        // "Later" was added to R1 after the analysis: a write of the analysed list would remove it again
        backendHas({ R1: ['Contribution', 'Later'] });
        const failed = await applyClassUpdates([{ resourceId: 'R1', label: 'Contribution 1', classIds: ['C100'] }]);

        expect(failed).toEqual([]);
        expect(updateResourceMock).toHaveBeenCalledExactlyOnceWith('R1', { classes: ['Contribution', 'Later', 'C100'] });
    });

    it('writes nothing for a resource that got the class in the meantime', async () => {
        backendHas({ R1: ['C100'] });
        await applyClassUpdates([{ resourceId: 'R1', label: 'Contribution 1', classIds: ['C100'] }]);
        expect(updateResourceMock).not.toHaveBeenCalled();
    });

    it('never has more than a few writes running at once', async () => {
        backendHas({});
        let running = 0;
        let mostAtOnce = 0;
        updateResourceMock.mockImplementation(async () => {
            running += 1;
            mostAtOnce = Math.max(mostAtOnce, running);
            await Promise.resolve();
            running -= 1;
        });
        const updates = Array.from({ length: 12 }, (_, index) => ({ resourceId: `R${index}`, label: `Resource ${index}`, classIds: ['C100'] }));

        expect(await applyClassUpdates(updates)).toEqual([]);
        expect(updateResourceMock).toHaveBeenCalledTimes(12);
        expect(mostAtOnce).toBeLessThanOrEqual(5);
    });

    it('returns the updates that failed and carries on with the others', async () => {
        backendHas({});
        updateResourceMock.mockImplementation(async (id) => {
            if (id === 'R1') {
                throw new Error('forbidden');
            }
        });
        const updates = [
            { resourceId: 'R1', label: 'Paper', classIds: ['C100'] },
            { resourceId: 'R2', label: 'Evaluation 1', classIds: ['C100'] },
        ];
        const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(await applyClassUpdates(updates)).toEqual([updates[0]]);
        expect(updateResourceMock).toHaveBeenCalledTimes(2);
        errorLog.mockRestore();
    });
});

describe('applyExtractedClasses', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        updateResourceMock.mockResolvedValue(undefined);
    });

    it('classifies the resources of the drafts this save stored, and no others', async () => {
        backendHas({});
        await applyExtractedClasses({
            resourcesByDraftId: {
                'tmp-proposal-0': [{ id: 'R1', label: 'Evaluation 1', classes: [] }],
                'tmp-proposal-1': [{ id: 'R2', label: 'Not stored', classes: [] }],
            },
            saved: { idMap: { 'tmp-proposal-0': 'R10' }, savedIds: ['R10'] },
            templates,
        });
        expect(updateResourceMock).toHaveBeenCalledExactlyOnceWith('R1', { classes: ['C100'] });
    });

    it('reports a failure in a message that stays and can run the failed writes again', async () => {
        backendHas({});
        updateResourceMock.mockRejectedValueOnce(new Error('offline'));
        const warning = vi.spyOn(toast, 'warning').mockImplementation(() => 'toast');
        const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

        await applyExtractedClasses({
            resourcesByDraftId: { 'tmp-proposal-0': [{ id: 'R1', label: 'Evaluation 1', classes: [] }] },
            saved: { idMap: { 'tmp-proposal-0': 'R10' }, savedIds: ['R10'] },
            templates,
        });

        expect(warning).toHaveBeenCalledOnce();
        const [[message, options]] = warning.mock.calls;
        expect(message).toBe('Could not apply the templates to Evaluation 1');
        expect(options?.timeout).toBe(0);

        // "Try again" writes the class this time and reports nothing more
        (options?.actionProps?.onPress as () => void)();
        await vi.waitFor(() => expect(updateResourceMock).toHaveBeenCalledTimes(2));
        expect(updateResourceMock).toHaveBeenLastCalledWith('R1', { classes: ['C100'] });
        expect(warning).toHaveBeenCalledOnce();

        warning.mockRestore();
        errorLog.mockRestore();
    });
});
