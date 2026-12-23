import { Button, Form, Modal } from '@heroui/react';
import { FC } from 'react';
import { z } from 'zod';

import ControlledTextField from '@/components/Form/ControlledTextField/ControlledTextField';
import useConfirmDiscardChanges from '@/components/Form/hooks/useConfirmDiscardChanges';
import useZodForm from '@/components/Form/hooks/useZodForm';
import { MAX_LENGTH_INPUT } from '@/constants/misc';

const schema = z.object({ label: z.string().trim().min(1, 'Please enter a label') });
type FormValues = z.infer<typeof schema>;

type GroupDialogProps = {
    /** The current label when an existing group is renamed. */
    initialLabel?: string;
    /** Receives the label; the dialog closes afterwards. */
    onSubmit: (label: string) => void;
    onClose: () => void;
};

/** Asks for the label of a group: of a new one around the selected nodes, or of an existing one. */
const GroupDialog: FC<GroupDialogProps> = ({ initialLabel, onSubmit, onClose }) => {
    const isNew = initialLabel === undefined;
    const {
        control,
        handleSubmit,
        formState: { isDirty },
    } = useZodForm({ schema, values: { label: initialLabel ?? '' } });
    const { requestClose, handleOpenChange } = useConfirmDiscardChanges({ isDirty, onClose });

    return (
        <Modal.Backdrop isOpen onOpenChange={handleOpenChange}>
            <Modal.Container size="md">
                <Modal.Dialog className="sm:max-w-lg">
                    <Form
                        onSubmit={handleSubmit(({ label }: FormValues) => {
                            onSubmit(label);
                            onClose();
                        })}
                        className="contents"
                    >
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Heading>{isNew ? 'Group nodes' : 'Rename group'}</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body>
                            <div className="p-1">
                                <ControlledTextField control={control} name="label" label="Group label" maxLength={MAX_LENGTH_INPUT} autoFocus />
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <Button type="submit" variant="primary" isDisabled={!isNew && !isDirty}>
                                {isNew ? 'Create group' : 'Save'}
                            </Button>
                            <Button variant="secondary" onPress={requestClose}>
                                Cancel
                            </Button>
                        </Modal.Footer>
                    </Form>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default GroupDialog;
