import { cn } from '@heroui/react';
import { FC } from 'react';

import DescriptionTooltip from '@/components/DescriptionTooltip/DescriptionTooltip';
import { parseFormattedLabel, UNKNOWN_PROPERTY_LABEL } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { ENTITIES } from '@/constants/graphSettings';

type FormattedLabelPreviewProps = {
    format: string;
    properties: PropertyShapeDraft[];
    /** `chips` frames every property like the insert chips of the editor; `inline` only tints it, for small print such as a node footer. */
    variant?: 'chips' | 'inline';
    /** Whether a known placeholder shows the description of its property on hover (the Overview). */
    withTooltips?: boolean;
    className?: string;
};

const SHAPE = {
    chips: 'mx-px inline-block rounded border px-1 align-baseline text-[0.85em] leading-snug',
    inline: 'rounded-xs px-0.5 font-medium',
};
// small print is cut off by its container instead of wrapping
const WRAP = {
    chips: 'whitespace-pre-wrap break-words',
    inline: '',
};
const TONE = {
    known: 'border-accent/30 bg-accent/10 text-accent-darker',
    unknown: 'border-(--warning-soft-foreground)/40 bg-(--warning-soft) text-(--warning-soft-foreground)',
};

/** The format as a reader will see it: the property labels in place of the `{P…}` placeholders, never the ids; an unknown placeholder is marked like the warning about it. */
const FormattedLabelPreview: FC<FormattedLabelPreviewProps> = ({ format, properties, variant = 'chips', withTooltips = false, className }) => (
    <span className={cn(WRAP[variant], className)} data-testid="formatted-label-preview">
        {parseFormattedLabel(format, properties).map((token) => {
            if (token.kind === 'text') {
                return <span key={token.start}>{token.value}</span>;
            }
            const chip = (
                <span
                    key={token.start}
                    className={cn(SHAPE[variant], TONE[token.label !== null ? 'known' : 'unknown'])}
                    title={token.label === null ? 'This property is not part of the template' : undefined}
                >
                    {token.label ?? UNKNOWN_PROPERTY_LABEL}
                </span>
            );
            if (!withTooltips || token.label === null) {
                return chip;
            }
            return (
                <DescriptionTooltip key={token.start} id={token.id} _class={ENTITIES.PREDICATE}>
                    {chip}
                </DescriptionTooltip>
            );
        })}
    </span>
);

export default FormattedLabelPreview;
