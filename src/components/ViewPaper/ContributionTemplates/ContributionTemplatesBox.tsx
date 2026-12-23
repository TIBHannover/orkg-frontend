import { faQuestionCircle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Tooltip } from '@heroui/react';
import { FC } from 'react';

import useAuthentication from '@/components/hooks/useAuthentication';
import TemplatesRecommendations from '@/components/ViewPaper/SmartSuggestions/TemplatesRecommendations';

type ContributionTemplatesBoxProps = {
    contributionId: string;
    isEditMode: boolean;
    paperTitle?: string;
    abstract?: string;
};

/**
 * The "Templates" box of the paper sidebar: the templates suggested for the contribution, to apply with
 * a click. Only for a signed-in user in edit mode; in view mode there is nothing to show, so no box either.
 */
const ContributionTemplatesBox: FC<ContributionTemplatesBoxProps> = ({ contributionId, isEditMode, paperTitle, abstract }) => {
    const { user } = useAuthentication();

    if (!user || !isEditMode) {
        return null;
    }

    return (
        <div className="flex w-full flex-col gap-3 rounded border border-border bg-surface px-4 py-3">
            <div className="inline-flex items-center gap-1 text-base font-semibold">
                Templates
                <Tooltip delay={0}>
                    <Tooltip.Trigger>
                        <FontAwesomeIcon icon={faQuestionCircle} className="cursor-help text-sm text-muted" />
                    </Tooltip.Trigger>
                    <Tooltip.Content showArrow className="max-w-[300px]">
                        <Tooltip.Arrow />
                        Templates describe how a contribution is structured. A suggested template can be applied with a click.
                    </Tooltip.Content>
                </Tooltip>
            </div>
            <TemplatesRecommendations title={paperTitle} abstract={abstract} resourceId={contributionId} />
        </div>
    );
};

export default ContributionTemplatesBox;
