import { faKeyboard } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Kbd, Popover, Tooltip } from '@heroui/react';
import { Fragment } from 'react';

import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import { SHORTCUTS } from '@/components/Templates/TemplateEditor/hooks/useEditorShortcuts';

const ShortcutsHelp = () => {
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const shortcuts = SHORTCUTS.filter((shortcut) => !shortcut.editOnly || isEditMode);

    return (
        <Popover>
            <Tooltip delay={300}>
                {/* the Button is the trigger of both the tooltip and the popover */}
                <Button isIconOnly size="sm" variant="tertiary" aria-label="Keyboard shortcuts" className="!h-8 !w-8 !min-w-8">
                    <FontAwesomeIcon icon={faKeyboard} />
                </Button>
                <Tooltip.Content>Keyboard shortcuts</Tooltip.Content>
            </Tooltip>
            <Popover.Content placement="bottom end">
                <Popover.Dialog className="p-3 max-w-[400px]">
                    <Popover.Heading className="mb-2 text-sm font-semibold">Keyboard shortcuts</Popover.Heading>
                    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
                        {shortcuts.map((shortcut) => (
                            <Fragment key={shortcut.description}>
                                <dt className="flex items-center gap-1">
                                    {shortcut.keys.map((key) => (
                                        <Kbd key={key} className="text-[11px]">
                                            {key}
                                        </Kbd>
                                    ))}
                                </dt>
                                <dd className="text-muted">{shortcut.description}</dd>
                            </Fragment>
                        ))}
                    </dl>
                    <p className="mt-3 text-xs text-muted">
                        Drag from the port on the right of a property to another template to make that template its class. Drop the wire on empty
                        space to create or link a template.
                    </p>
                </Popover.Dialog>
            </Popover.Content>
        </Popover>
    );
};

export default ShortcutsHelp;
