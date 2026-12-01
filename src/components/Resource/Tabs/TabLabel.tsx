import { Chip, Skeleton } from '@heroui/react';
import useSWR from 'swr';

import useStatementCount from '@/components/hooks/useStatementCount';
import { getPapersLinkedToResource, pathsUrl } from '@/services/backend/paths';

type TabLabelProps = {
    tabKey: string;
    id: string;
    label: string;
};

const TabLabel = ({ tabKey, id, label }: TabLabelProps) => {
    const { data: count, isLoading: isStatisticsLoading } = useSWR(
        // only the page metadata is read for the count, so fetch a single row
        tabKey === 'papers' ? [{ id, page: 0, size: 1 }, pathsUrl, 'getPapersLinkedToResource'] : null,
        ([params]) => getPapersLinkedToResource(params),
    );

    const { count: countStatements, isLoading: isStatementsStatsLoading } = useStatementCount({
        subjectId: tabKey === 'information' ? id : undefined,
    });

    // "Incoming statements" badge: the number of statements that have this resource in their object
    // position
    const { count: incomingStatementCount, isLoading: isIncomingStatementCountLoading } = useStatementCount({
        objectId: tabKey === 'statements' ? id : undefined,
    });

    const isLoading = isStatisticsLoading || isStatementsStatsLoading || isIncomingStatementCountLoading;

    return (
        <span className="cursor-pointer">
            {label}
            {(isLoading || count || isStatementsStatsLoading || countStatements !== undefined || incomingStatementCount !== undefined) && (
                <Chip className="ml-1 px-2">
                    {isLoading && <Skeleton className="w-2.5 h-4 rounded" />}
                    {!isStatisticsLoading && count?.page?.totalElements?.toLocaleString('en-US', { notation: 'compact' })}
                    {!isStatementsStatsLoading && countStatements?.toLocaleString('en-US', { notation: 'compact' })}
                    {!isIncomingStatementCountLoading && incomingStatementCount?.toLocaleString('en-US', { notation: 'compact' })}
                </Chip>
            )}
        </span>
    );
};

export default TabLabel;
