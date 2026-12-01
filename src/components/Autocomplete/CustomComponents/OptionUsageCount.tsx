import { faArrowRight, faCubes } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import pluralize from 'pluralize';

import useOptionUsageCount from '@/components/Autocomplete/hooks/useOptionUsageCount';
import { OptionType } from '@/components/Autocomplete/types';

type OptionUsageCountProps = {
    data: OptionType;
    isFocused: boolean;
    isSelected: boolean;
};

/**
 * Inline usage count for an autocomplete option. Renders nothing until the count arrives
 * (the parent row reserves the height) and fades in on the same baseline as the preceding text.
 */
const OptionUsageCount = ({ data, isFocused, isSelected }: OptionUsageCountProps) => {
    const { kind, count } = useOptionUsageCount(data);

    if (!count) {
        return null;
    }

    const iconClassName = !isFocused ? 'text-muted' : 'text-secondary';
    const textClassName = !isFocused && !isSelected ? 'text-muted' : '';
    const formattedCount = count.toLocaleString('en-US', { notation: 'compact' });

    return (
        <span className="text-sm animate-[delayedFadeIn_150ms_ease-out_300ms_both] motion-reduce:opacity-100">
            {' '}
            <FontAwesomeIcon icon={kind === 'instances' ? faCubes : faArrowRight} className={iconClassName} />{' '}
            <i className={textClassName}>
                {kind === 'referred' && `Referred: ${formattedCount} ${pluralize('time', count)}`}
                {kind === 'used' && `Used: ${formattedCount} ${pluralize('time', count)}`}
                {kind === 'instances' && `${formattedCount} ${pluralize('instance', count)}`}
            </i>
        </span>
    );
};

export default OptionUsageCount;
