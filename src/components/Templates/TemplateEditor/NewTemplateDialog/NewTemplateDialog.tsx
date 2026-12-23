import { Button, Description, Form, Label, Modal } from '@heroui/react';
import { FC, useState } from 'react';
import { z } from 'zod';

import ButtonWithLoading from '@/components/ButtonWithLoading/ButtonWithLoading';
import ControlledTextField from '@/components/Form/ControlledTextField/ControlledTextField';
import useConfirmDiscardChanges from '@/components/Form/hooks/useConfirmDiscardChanges';
import useZodForm from '@/components/Form/hooks/useZodForm';
import useMembership from '@/components/hooks/useMembership';
import ClassPicker from '@/components/Templates/TemplateEditor/ClassPicker/ClassPicker';
import { createPendingRef, findPendingByLabel } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { createEmptyTemplateDraft, newClassLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import usePendingEntities from '@/components/Templates/TemplateEditor/hooks/usePendingEntities';
import useSystemClassGuard from '@/components/Templates/TemplateEditor/hooks/useSystemClassGuard';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import useTemplateForClass from '@/components/Templates/TemplateEditor/hooks/useTemplateForClass';
import type { LinkDialogOptions } from '@/components/Templates/TemplateEditor/TemplateWorkspace/CanvasDialogsContext';
import { MAX_LENGTH_INPUT } from '@/constants/misc';

const schema = z.object({ label: z.string().trim().min(1, 'Please enter a name') });
type FormValues = z.infer<typeof schema>;

type NewTemplateDialogProps = {
    options: LinkDialogOptions;
    onClose: () => void;
};

/**
 * Creates a nested template as an unsaved draft on the canvas. Nothing is sent to the backend
 * until Save, a new class included: it is pending until then.
 */
const NewTemplateDialog: FC<NewTemplateDialogProps> = ({ options, onClose }) => {
    const { dispatch, templates } = useTemplateEditor();
    const templateByClass = useEditorSelector(({ derived }) => derived.templateByClass);
    const { observatoryId, organizationId } = useMembership();
    const [targetClass, setTargetClass] = useState<EntityRef | null>(options.classHint ?? null);
    const pendingClasses = usePendingEntities('class');
    const {
        control,
        handleSubmit,
        formState: { isSubmitting, isDirty },
    } = useZodForm({ schema, defaultValues: { label: options.classHint?.label ?? '' } });
    const { requestClose, handleOpenChange } = useConfirmDiscardChanges({ isDirty, onClose });

    const classLocked = !!options.classHint;

    const onSubmit = (values: FormValues) => {
        const classLabel = newClassLabel(values.label);
        // a pending class of that name is reused unless another template already describes it
        const knownClass = findPendingByLabel(
            pendingClasses.filter((cls) => !templateByClass.has(cls.id)),
            classLabel,
        );
        const draft = createEmptyTemplateDraft({
            label: values.label,
            // without a class, one named after the template is created with it on Save
            targetClass: targetClass ?? knownClass ?? createPendingRef('class', { label: classLabel }),
            observatories: observatoryId ? [observatoryId] : [],
            organizations: organizationId ? [organizationId] : [],
        });
        dispatch({ type: 'template/createNew', draft, position: options.position, linkFrom: options.linkFrom });
        onClose();
    };

    // a class can only be described by one template: check the canvas and the backend
    const onCanvasId = targetClass ? templateByClass.get(targetClass.id) : undefined;
    const onCanvasForClass = onCanvasId ? templates[onCanvasId] : undefined;
    const { template: backendForClass, isLoading: isLookingUpClass } = useTemplateForClass(onCanvasForClass ? null : targetClass?.id);
    const existingLabel = onCanvasForClass?.label ?? backendForClass?.label;
    const hasExistingTemplate = !!onCanvasForClass || !!backendForClass;
    // a literal datatype never gets a template; a class the ORKG relies on only gets one from a curator
    const { classProblem } = useSystemClassGuard();
    const problem = classProblem(targetClass?.id);

    const loadExisting = () => {
        if (!backendForClass) {
            return;
        }
        dispatch({ type: 'template/addExisting', template: backendForClass, position: options.position, linkFrom: options.linkFrom });
        onClose();
    };

    return (
        <Modal.Backdrop isOpen onOpenChange={handleOpenChange} isDismissable={!isSubmitting}>
            <Modal.Container>
                <Modal.Dialog>
                    <Form onSubmit={handleSubmit(onSubmit)} className="contents">
                        <Modal.Header>
                            <Modal.CloseTrigger />
                            <Modal.Heading>New template</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body className="flex flex-col gap-4">
                            <ControlledTextField
                                control={control}
                                name="label"
                                label="Name"
                                placeholder="e.g. Measurement"
                                maxLength={MAX_LENGTH_INPUT}
                                isDisabled={isSubmitting}
                            />
                            <div className="flex flex-col gap-1">
                                <Label htmlFor="new-template-class">
                                    Target class {!classLocked && <span className="font-normal italic text-muted">(optional)</span>}
                                </Label>
                                <ClassPicker
                                    value={targetClass}
                                    onChange={setTargetClass}
                                    isClearable
                                    isDisabled={classLocked || isSubmitting}
                                    inputId="new-template-class"
                                />
                                <Description className="text-xs text-muted">
                                    {classLocked
                                        ? 'The template describes the class the property points at.'
                                        : 'The class this template describes. If left empty, a class named after the template is created when you save.'}
                                </Description>
                                {problem && <div className="text-xs text-danger">{problem}</div>}
                                {hasExistingTemplate && (
                                    <div className="flex flex-col items-start gap-1 text-xs text-danger">
                                        <span>
                                            &quot;{existingLabel || 'A template'}&quot; already describes this class; every class can have only one
                                            template.
                                        </span>
                                        {backendForClass && !onCanvasForClass && (
                                            <Button size="sm" variant="secondary" className="!h-7" onPress={loadExisting}>
                                                Add it to the canvas instead
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <Button variant="ghost" onPress={requestClose} isDisabled={isSubmitting}>
                                Cancel
                            </Button>
                            <ButtonWithLoading
                                type="submit"
                                variant="primary"
                                isLoading={isSubmitting || isLookingUpClass}
                                isDisabled={hasExistingTemplate || !!problem}
                            >
                                Add to canvas
                            </ButtonWithLoading>
                        </Modal.Footer>
                    </Form>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default NewTemplateDialog;
