import { faCheck, faTimes, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, cn, Popover, Tooltip } from '@heroui/react';
import { FC, useState } from 'react';

import ConfirmationTooltip from '@/components/FloatingUI/ConfirmationTooltip/ConfirmationTooltip';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';

type DeletePropertyButtonProps = {
    templateId: string;
    propertyKey: string;
    /** Look of the trash button; it carries `aria-expanded` while its confirmation is open. */
    className?: string;
    dialogClassName?: string;
};

/**
 * The trash button of a property. It only opens the app's "are you sure?" popover; confirming
 * there is the one way a property is removed, from the inspector and from the canvas alike.
 */
const DeletePropertyButton: FC<DeletePropertyButtonProps> = ({ templateId, propertyKey, className, dialogClassName }) => {
    const { dispatch } = useEditorDispatch();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Tooltip delay={300} isDisabled={isOpen}>
            <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
                <Button isIconOnly size="sm" variant="tertiary" aria-label="Delete property" className={cn('text-danger', className)}>
                    <FontAwesomeIcon icon={faTrash} />
                </Button>
                <Popover.Content placement="bottom">
                    <Popover.Dialog className={dialogClassName}>
                        <Popover.Arrow />
                        <ConfirmationTooltip
                            message="Delete this property?"
                            onClose={() => setIsOpen(false)}
                            buttons={[
                                {
                                    title: 'Delete',
                                    color: 'danger',
                                    icon: faCheck,
                                    action: () => dispatch({ type: 'property/remove', templateId, key: propertyKey }),
                                },
                                { title: 'Cancel', color: 'secondary', icon: faTimes },
                            ]}
                        />
                    </Popover.Dialog>
                </Popover.Content>
            </Popover>
            <Tooltip.Content>Delete property</Tooltip.Content>
        </Tooltip>
    );
};

export default DeletePropertyButton;
