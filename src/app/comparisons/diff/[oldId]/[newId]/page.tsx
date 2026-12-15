'use client';

import dayjs from 'dayjs';

import { isDoubleBlindUntilConferenceStart } from '@/components/Comparison/hooks/useComparison';
import DiffView from '@/components/DiffView/DiffView';
import useDiff from '@/components/DiffView/useDiff';
import { MISC } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { getComparison, getComparisonContents } from '@/services/backend/comparisons';
import { getConferenceById } from '@/services/backend/conferences-series';
import { Comparison } from '@/services/backend/types';

const isComparisonAnonymized = async (comparison: Comparison) => {
    if (comparison.isAnonymized) {
        return true;
    }
    const organizationId = comparison.organizations?.[0];
    if (!organizationId || organizationId === MISC.UNKNOWN_ID) {
        return false;
    }
    // the organization is only a conference series for some comparisons, the lookup 404s otherwise
    const conferenceSeries = await getConferenceById(organizationId).catch(() => undefined);
    return isDoubleBlindUntilConferenceStart(conferenceSeries);
};

const ComparisonDiff = () => {
    const { comparisonToPlainText } = useDiff();

    const getTitleData = (comparison: Comparison, isAnonymized: boolean) => ({
        creator: isAnonymized ? null : comparison.createdBy,
        route: reverse(ROUTES.COMPARISON, { comparisonId: comparison.id }),
        headerText: <span>Published on {comparison ? dayjs(comparison.createdAt).format('DD MMMM YYYY - H:m:s') : null}</span>,
        buttonText: 'View comparison',
    });

    const getData = async ({ oldId, newId }: { oldId: string; newId: string }) => {
        const [oldComparison, newComparison, oldContents, newContents] = await Promise.all([
            getComparison(oldId),
            getComparison(newId),
            getComparisonContents(oldId),
            getComparisonContents(newId),
        ]);
        const anonymizedFlags = await Promise.all([isComparisonAnonymized(oldComparison), isComparisonAnonymized(newComparison)]);
        // one anonymized version hides both sides, otherwise the other version would reveal the same people
        const isAnonymized = anonymizedFlags.some(Boolean);

        return {
            oldText: comparisonToPlainText({ comparison: oldComparison, comparisonContents: oldContents, includeAuthors: !isAnonymized }),
            newText: comparisonToPlainText({ comparison: newComparison, comparisonContents: newContents, includeAuthors: !isAnonymized }),
            oldTitleData: getTitleData(oldComparison, isAnonymized),
            newTitleData: getTitleData(newComparison, isAnonymized),
        };
    };

    return <DiffView diffRoute={ROUTES.COMPARISON_DIFF} type="comparison" getData={getData} />;
};

export default ComparisonDiff;
