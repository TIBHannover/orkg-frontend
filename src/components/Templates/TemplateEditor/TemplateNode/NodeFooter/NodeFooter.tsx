import { faLock, faLockOpen, faQuoteLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Switch, Tooltip } from '@heroui/react';
import { FC } from 'react';

import FormattedLabelPreview from '@/components/Templates/TemplateEditor/FormattedLabelEditor/FormattedLabelPreview';
import { describeFormattedLabel } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';

type NodeFooterProps = {
    templateId: string;
};

const NodeFooter: FC<NodeFooterProps> = ({ templateId }) => {
    const { draft, update, canEdit } = useTemplateDraft(templateId);

    if (!draft) {
        return null;
    }

    return (
        <div className="rounded-b-md border-t border-border bg-surface-secondary text-xs text-secondary-darker">
            {draft.hasLabelFormat && draft.formattedLabel && (
                <Tooltip>
                    {/* the trigger wraps its child in an element as wide as the content: without a width the line never truncates */}
                    <Tooltip.Trigger className="block w-full">
                        <div className="flex min-w-0 items-center gap-1.5 border-b border-border px-3 py-1.5" data-testid="node-formatted-label">
                            <FontAwesomeIcon icon={faQuoteLeft} className="shrink-0 text-[10px] text-muted" />
                            <span className="shrink-0 text-muted">Label</span>
                            <FormattedLabelPreview
                                format={draft.formattedLabel}
                                properties={draft.properties}
                                variant="inline"
                                className="block min-w-0 truncate text-foreground"
                            />
                        </div>
                    </Tooltip.Trigger>
                    <Tooltip.Content className="break-normal">
                        Resources of this template are labelled by their values: {describeFormattedLabel(draft.formattedLabel, draft.properties)}
                    </Tooltip.Content>
                </Tooltip>
            )}
            <div className="flex items-center px-3 py-1">
                {canEdit ? (
                    <Switch
                        size="sm"
                        isSelected={draft.isClosed}
                        onChange={(isSelected) => update({ isClosed: isSelected })}
                        className="nodrag flex items-center gap-2"
                        aria-label="Strict template"
                    >
                        <Switch.Content>
                            <Switch.Control className={draft.isClosed ? undefined : 'bg-secondary-solid'}>
                                <Switch.Thumb />
                            </Switch.Control>
                            <span className="text-xs">Strict</span>
                        </Switch.Content>
                    </Switch>
                ) : (
                    <Tooltip>
                        <Tooltip.Trigger>
                            <span>
                                <FontAwesomeIcon icon={draft.isClosed ? faLock : faLockOpen} /> {draft.isClosed ? 'Strict' : 'Open'}
                            </span>
                        </Tooltip.Trigger>
                        <Tooltip.Content>
                            {draft.isClosed ? 'Users cannot add properties beyond the ones defined here' : 'Users can add additional properties'}
                        </Tooltip.Content>
                    </Tooltip>
                )}
            </div>
        </div>
    );
};

export default NodeFooter;
