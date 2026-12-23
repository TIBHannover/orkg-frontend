import { Button, Form, Label, Modal } from '@heroui/react';
import capitalize from 'capitalize';
import { FC, ReactNode } from 'react';
import { useController, useWatch } from 'react-hook-form';
import { z } from 'zod';

import Autocomplete from '@/components/Autocomplete/Autocomplete';
import type { OptionType } from '@/components/Autocomplete/types';
import type { DiagramEntity } from '@/components/DiagramEditor/helpers/types';
import ControlledSelect from '@/components/Form/ControlledSelect/ControlledSelect';
import useConfirmDiscardChanges from '@/components/Form/hooks/useConfirmDiscardChanges';
import useZodForm from '@/components/Form/hooks/useZodForm';
import type { EntityType } from '@/services/backend/types';

const getSchema = (isOptional: boolean) =>
    z.object({
        entityType: z.string(),
        // built by this dialog, never typed in: only its presence needs checking
        entity: z.custom<DiagramEntity | null>().refine((entity) => isOptional || !!entity, 'Please select an entry or type a label'),
    });

type EntityDialogProps = {
    title: string;
    description?: ReactNode;
    submitLabel: string;
    /** The kinds of ORKG entities to choose from; with a single one the choice is not shown. */
    entityTypes: EntityType[];
    /** The current value when an existing node or edge is edited. */
    initialEntity?: DiagramEntity;
    /** An empty value can be submitted: an edge does not need a label. */
    isOptional?: boolean;
    /** Receives the entity (`null` for an empty value); the dialog closes afterwards. */
    onSubmit: (entity: DiagramEntity | null) => void;
    onClose: () => void;
};

/**
 * Asks what a node or an edge stands for: an entity of the ORKG picked from the autocomplete, or
 * a text typed in its place.
 */
const EntityDialog: FC<EntityDialogProps> = ({
    title,
    description,
    submitLabel,
    entityTypes,
    initialEntity,
    isOptional = false,
    onSubmit,
    onClose,
}) => {
    const {
        control,
        handleSubmit,
        setValue,
        formState: { isDirty },
    } = useZodForm({
        schema: getSchema(isOptional),
        values: {
            entityType: initialEntity?._class && entityTypes.includes(initialEntity._class) ? initialEntity._class : entityTypes[0],
            entity: initialEntity ?? null,
        },
    });
    const entityType = useWatch({ control, name: 'entityType' });
    const { field: entityField, fieldState: entityState } = useController({ control, name: 'entity' });
    const { requestClose, handleOpenChange } = useConfirmDiscardChanges({ isDirty, onClose });

    const inputId = `diagram-entity-${entityType}`;

    return (
        <Modal.Backdrop isOpen onOpenChange={handleOpenChange}>
            <Modal.Container size="md">
                <Modal.Dialog className="sm:max-w-lg">
                    <Form
                        onSubmit={handleSubmit(({ entity }) => {
                            onSubmit(entity);
                            onClose();
                        })}
                        className="contents"
                    >
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Heading>{title}</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body>
                            <div className="flex flex-col gap-3 p-1">
                                {description && <p className="m-0">{description}</p>}
                                {entityTypes.length > 1 && (
                                    <ControlledSelect
                                        control={control}
                                        name="entityType"
                                        label="Type"
                                        options={entityTypes.map((type) => ({ id: type, label: capitalize(type) }))}
                                        // an entity of the other kind cannot stay selected
                                        onChange={() => setValue('entity', null, { shouldDirty: true })}
                                    />
                                )}
                                <div className="flex flex-col gap-1">
                                    <Label htmlFor={inputId}>{capitalize(entityType)}</Label>
                                    <Autocomplete
                                        // the options of one entity type must not survive the switch to another
                                        key={entityType}
                                        inputId={inputId}
                                        entityType={entityType}
                                        placeholder={`Select or type to enter a ${entityType}`}
                                        allowCreate
                                        enableExternalSources={false}
                                        isClearable={isOptional}
                                        isInvalid={entityState.invalid}
                                        value={entityField.value as OptionType | null}
                                        onBlur={entityField.onBlur}
                                        onChange={(option, { action }) => {
                                            if (!option) {
                                                entityField.onChange(null);
                                            } else if (action === 'create-option') {
                                                // free text: it is not an entity of the ORKG, its label stands in for the id
                                                entityField.onChange({ id: option.label, label: option.label, linked: false, _class: entityType });
                                            } else {
                                                entityField.onChange({
                                                    id: option.id,
                                                    label: option.label,
                                                    linked: true,
                                                    _class: entityType,
                                                    ...(option.classes && { classes: option.classes }),
                                                });
                                            }
                                        }}
                                    />
                                    {entityState.error && <span className="text-sm text-danger">{entityState.error.message}</span>}
                                </div>
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <Button type="submit" variant="primary" isDisabled={!!initialEntity && !isDirty}>
                                {submitLabel}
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

export default EntityDialog;
