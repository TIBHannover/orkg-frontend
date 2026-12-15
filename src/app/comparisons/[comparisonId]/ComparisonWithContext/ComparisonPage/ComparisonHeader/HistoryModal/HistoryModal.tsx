import { FC } from 'react';

import useComparison from '@/components/Comparison/hooks/useComparison';
import HistoryModalComponent from '@/components/HistoryModal/HistoryModal';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type HistoryModalProps = {
    comparisonId: string;
    toggle: () => void;
    showDialog?: boolean;
    comparedComparisonId?: string;
};

const HistoryModal: FC<HistoryModalProps> = ({ comparedComparisonId, toggle, showDialog = true, comparisonId }) => {
    const { comparison, isAnonymized } = useComparison(comparisonId);

    if (!comparison) {
        return null;
    }

    const versions = (comparison.versions?.published ?? []).map((version) => ({
        id: version.id,
        created_at: version.createdAt,
        created_by: version.createdBy,
        isSelected: comparisonId === version.id || comparedComparisonId === version.id,
        link: reverse(ROUTES.COMPARISON, { comparisonId: version.id }),
        changelog: version.label,
    }));

    return (
        <HistoryModalComponent
            id={comparisonId}
            show={showDialog}
            toggle={toggle}
            title="Comparison history"
            versions={versions}
            routeDiff={ROUTES.COMPARISON_DIFF}
            showCreators={!isAnonymized}
        />
    );
};

export default HistoryModal;
