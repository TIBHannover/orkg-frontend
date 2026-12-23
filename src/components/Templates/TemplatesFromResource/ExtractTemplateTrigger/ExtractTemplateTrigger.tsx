import { Button, cn, Tooltip } from '@heroui/react';
import { FC, useId } from 'react';

export const COMPARISON_EXTRACT_TOOLTIP = 'Extract a template from the selected properties of this comparison';

type ExtractTemplateTriggerProps = {
    /** What the button does, or why it is disabled. */
    tooltip: string;
    isDisabled: boolean;
    onPress: () => void;
    size?: 'sm';
    className?: string;
};

/** The "Extract template" button, with a tooltip that still shows while the button is disabled. */
const ExtractTemplateTrigger: FC<ExtractTemplateTriggerProps> = ({ tooltip, isDisabled, onPress, size, className }) => {
    const descriptionId = useId();

    return (
        <Tooltip delay={0}>
            {/* The wrapper keeps the tooltip available when the button itself is disabled. */}
            <Tooltip.Trigger className="inline-flex shrink-0" role="presentation" tabIndex={-1}>
                <Button
                    aria-describedby={descriptionId}
                    variant="outline"
                    size={size}
                    className={cn(className, isDisabled && 'pointer-events-none')}
                    isDisabled={isDisabled}
                    onPress={onPress}
                >
                    Extract template
                </Button>
            </Tooltip.Trigger>
            <span id={descriptionId} className="sr-only">
                {tooltip}
            </span>
            <Tooltip.Content showArrow>
                <Tooltip.Arrow />
                {tooltip}
            </Tooltip.Content>
        </Tooltip>
    );
};

export default ExtractTemplateTrigger;
