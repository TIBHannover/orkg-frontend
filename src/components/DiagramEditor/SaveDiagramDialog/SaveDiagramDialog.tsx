import { Alert, Button, Form, Modal, toast } from '@heroui/react';
import { useReactFlow } from '@xyflow/react';
import Link from 'next/link';
import { FC } from 'react';
import { z } from 'zod';

import ButtonWithLoading from '@/components/ButtonWithLoading/ButtonWithLoading';
import { serializeDiagram } from '@/components/DiagramEditor/helpers/diagramStorage';
import type { DiagramEdge, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import ControlledTextField from '@/components/Form/ControlledTextField/ControlledTextField';
import FormRootError from '@/components/Form/FormRootError/FormRootError';
import useConfirmDiscardChanges from '@/components/Form/hooks/useConfirmDiscardChanges';
import useZodForm from '@/components/Form/hooks/useZodForm';
import applyServerErrorsToForm from '@/components/Form/utils/applyServerErrors';
import UserAvatar from '@/components/UserAvatar/UserAvatar';
import { CLASSES, MISC, PREDICATES } from '@/constants/graphSettings';
import { MAX_LENGTH_INPUT } from '@/constants/misc';
import ROUTES from '@/constants/routes';
import THING_TYPES from '@/constants/thingTypes';
import { reverse } from '@/lib/namedRoute';
import { createResource, deleteResource } from '@/services/backend/resources';
import { createResourceStatement } from '@/services/backend/statements';
import type { Resource } from '@/services/backend/types';
import { createThing } from '@/services/simcomp';

const schema = z.object({ label: z.string().trim().min(1, 'Please enter a label') });
type FormValues = z.infer<typeof schema>;

type SaveDiagramDialogProps = {
    /** The published diagram that was edited: the saved diagram becomes a new version of it. */
    previousVersion?: Resource;
    /** Called with the id of the published diagram. */
    onSaved: (id: string) => void;
    onClose: () => void;
};

/**
 * Publishes the diagram on the canvas. A diagram is never overwritten: saving creates a resource
 * of the class Diagram, stores the diagram under its id and, when a published diagram was edited,
 * links the two as versions. Must be rendered inside the ReactFlowProvider.
 */
const SaveDiagramDialog: FC<SaveDiagramDialogProps> = ({ previousVersion, onSaved, onClose }) => {
    const { toObject } = useReactFlow<DiagramNode, DiagramEdge>();
    const {
        control,
        handleSubmit,
        setError,
        formState: { isDirty, isSubmitting, errors },
    } = useZodForm({ schema, values: { label: previousVersion?.label ?? '' } });
    const { requestClose, handleOpenChange } = useConfirmDiscardChanges({ isDirty, onClose });

    const onSubmit = async ({ label }: FormValues) => {
        let resourceId: string | undefined;
        try {
            resourceId = await createResource({ label, classes: [CLASSES.DIAGRAM] });
            await createThing({ thingType: THING_TYPES.DIAGRAM, thingKey: resourceId, data: serializeDiagram(toObject()) });
        } catch (error) {
            if (resourceId) {
                // a resource without its diagram would show up in the list as a diagram that cannot be opened
                await deleteResource(resourceId).catch(() => undefined);
            }
            const handled = await applyServerErrorsToForm(error, { setError, knownFields: Object.keys(schema.shape) });
            if (!handled) {
                toast.danger('Something went wrong while saving the diagram');
            }
            return;
        }

        if (previousVersion) {
            try {
                await createResourceStatement(resourceId, PREDICATES.HAS_PREVIOUS_VERSION, previousVersion.id);
            } catch {
                // the diagram itself is published: saving again would publish a second copy
                toast.warning('The diagram was saved, but it could not be linked to its previous version');
            }
        }
        toast.success('Diagram published successfully');
        onSaved(resourceId);
    };

    return (
        <Modal.Backdrop
            isOpen
            isDismissable={!isSubmitting}
            onOpenChange={(open) => {
                if (!isSubmitting) {
                    handleOpenChange(open);
                }
            }}
        >
            <Modal.Container size="md">
                <Modal.Dialog className="sm:max-w-lg">
                    <Form onSubmit={handleSubmit(onSubmit)} className="contents">
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Heading>Save diagram</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body>
                            <div className="flex flex-col gap-3 p-1">
                                <FormRootError message={errors.root?.server?.message} title="Could not save the diagram" />
                                {previousVersion && (
                                    <Alert status="accent">
                                        <Alert.Indicator />
                                        <Alert.Content>
                                            <Alert.Description>
                                                You are publishing a new version of the diagram. The diagram you are about to save will be marked as a
                                                new version of the{' '}
                                                <Link target="_blank" href={reverse(ROUTES.DIAGRAM, { id: previousVersion.id })}>
                                                    original diagram
                                                </Link>
                                                {previousVersion.createdBy !== MISC.UNKNOWN_ID && (
                                                    <>
                                                        {' created by '}
                                                        <UserAvatar showDisplayName userId={previousVersion.createdBy} />
                                                    </>
                                                )}
                                                .
                                            </Alert.Description>
                                        </Alert.Content>
                                    </Alert>
                                )}
                                <ControlledTextField
                                    control={control}
                                    name="label"
                                    label="Diagram label"
                                    maxLength={MAX_LENGTH_INPUT}
                                    isDisabled={isSubmitting}
                                    autoFocus
                                />
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <ButtonWithLoading type="submit" variant="primary" isLoading={isSubmitting} loadingMessage="Saving">
                                Save
                            </ButtonWithLoading>
                            <Button variant="secondary" onPress={requestClose} isDisabled={isSubmitting}>
                                Cancel
                            </Button>
                        </Modal.Footer>
                    </Form>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default SaveDiagramDialog;
