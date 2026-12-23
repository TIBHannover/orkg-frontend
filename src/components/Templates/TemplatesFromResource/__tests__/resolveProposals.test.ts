import { classUpdatesForSavedDrafts } from '@/components/Templates/TemplatesFromResource/helpers/resolveProposals';

describe('classUpdatesForSavedDrafts', () => {
    it('classifies from the saved target class and merges two classes onto one resource', () => {
        const updates = classUpdatesForSavedDrafts(
            {
                'tmp-proposal-0': [{ id: 'R1', label: 'Contribution 1', classes: ['Contribution'] }],
                'tmp-proposal-1': [
                    { id: 'R1', label: 'Contribution 1', classes: ['Contribution'] },
                    { id: 'R_e1', label: 'Evaluation 1', classes: ['C101'] },
                ],
            },
            { idMap: { 'tmp-proposal-0': 'R10', 'tmp-proposal-1': 'R11' }, savedIds: ['R10', 'R11'] },
            (savedId) => (savedId === 'R10' ? 'C100' : 'C101'),
        );
        // R_e1 already carries C101, so only R1 is updated, with both new classes folded into one update;
        // the classes it already has are not part of it: the write reads them when it runs
        expect(updates).toEqual([{ resourceId: 'R1', label: 'Contribution 1', classIds: ['C100', 'C101'] }]);
    });

    it('finds a draft stored by a later save through the ids it got on the way', () => {
        const resourcesByDraftId = { 'tmp-proposal-0': [{ id: 'R1', label: 'Contribution 1', classes: [] }] };
        // first save: created as R10, but not read back, so it is not among the saved ones yet
        const idMap = { 'tmp-proposal-0': 'R10' };
        expect(classUpdatesForSavedDrafts(resourcesByDraftId, { idMap, savedIds: [] }, () => 'C100')).toEqual([]);
        // second save: the draft is known under its stored id by now
        expect(classUpdatesForSavedDrafts(resourcesByDraftId, { idMap: { ...idMap, R10: 'R10' }, savedIds: ['R10'] }, () => 'C100')).toEqual([
            { resourceId: 'R1', label: 'Contribution 1', classIds: ['C100'] },
        ]);
    });

    it('adds nothing for a draft that was not saved', () => {
        expect(
            classUpdatesForSavedDrafts(
                { 'tmp-proposal-0': [{ id: 'R9', label: 'Skipped', classes: [] }] },
                { idMap: { 'tmp-proposal-0': 'R10' }, savedIds: [] },
                () => 'C100',
            ),
        ).toEqual([]);
    });

    it('adds nothing for a saved draft without a target class', () => {
        expect(
            classUpdatesForSavedDrafts(
                { 'tmp-proposal-0': [{ id: 'R9', label: 'No class', classes: [] }] },
                { idMap: { 'tmp-proposal-0': 'R10' }, savedIds: ['R10'] },
                () => null,
            ),
        ).toEqual([]);
    });
});
