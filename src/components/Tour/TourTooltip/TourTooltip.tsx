import { Button } from '@heroui/react';
import { FC } from 'react';
import type { TooltipRenderProps } from 'react-joyride';

/**
 * The guided tours' tooltip: the ORKG look (Tailwind tokens, dark mode included) in place of
 * Joyride's inline-styled default.
 */
const TourTooltip: FC<TooltipRenderProps> = ({ controls, index, isLastStep, size, step, tooltipProps }) => (
    <div {...tooltipProps} className="relative max-w-[340px] rounded-lg border border-border bg-surface p-4 text-foreground shadow-2xl">
        {step.title && <h2 className="mb-2 text-base font-semibold">{step.title}</h2>}
        <div className="text-sm leading-relaxed text-muted [&_a]:text-accent [&_a]:underline [&_strong]:font-semibold [&_strong]:text-foreground">
            {step.content}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-xs text-muted" aria-live="polite">
                {index + 1} / {size}
            </span>
            <div className="flex items-center gap-2">
                {index > 0 && (
                    <Button size="sm" variant="ghost" onPress={() => controls.prev()}>
                        Back
                    </Button>
                )}
                {!isLastStep && (
                    <Button size="sm" variant="ghost" onPress={() => controls.skip()}>
                        Skip tour
                    </Button>
                )}
                {/* Joyride focuses the element with this `data-action` when a step opens */}
                <Button size="sm" data-action="primary" onPress={() => controls.next()}>
                    {isLastStep ? 'Done' : 'Next'}
                </Button>
            </div>
        </div>
    </div>
);

export default TourTooltip;
