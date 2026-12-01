'use client';

import useSWR from 'swr';

import { getStatistics, statisticsUrl } from '@/services/backend/statistics';

export type StatementCountFilters = {
    subjectId?: string;
    predicateId?: string;
    objectId?: string;
};

type UseStatementCountOptions = {
    isEnabled?: boolean;
};

/**
 * Number of statements matching the given position filter(s), via the `things/statement-count`
 * metric. `objectId` counts incoming statements; `predicateId` counts property usage
 * (orkg-frontend#1930).
 */
const useStatementCount = ({ subjectId, predicateId, objectId }: StatementCountFilters, { isEnabled = true }: UseStatementCountOptions = {}) => {
    const parameters = {
        ...(subjectId && { subject_id: subjectId }),
        ...(predicateId && { predicate_id: predicateId }),
        ...(objectId && { object_id: objectId }),
    };
    const hasFilters = Object.keys(parameters).length > 0;

    const { data, isLoading, error } = useSWR(
        isEnabled && hasFilters
            ? [{ group: 'things', name: 'statement-count', parameters, responseFormat: 'SLIM' as const }, statisticsUrl, 'getStatistics']
            : null,
        ([params]) => getStatistics(params),
        { shouldRetryOnError: false },
    );

    return { count: data?.value, isLoading, error };
};

export default useStatementCount;
