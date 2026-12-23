import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { FC } from 'react';

import CardinalityPicker from '@/components/Templates/TemplateEditor/CardinalityPicker/CardinalityPicker';
import { inspectorFieldId, type InspectorInputId, issueForField, issuesForSection } from '@/components/Templates/TemplateEditor/helpers/issueFields';
import { isNumberRange, isStringRange, rangeToRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import usePredicateCreation from '@/components/Templates/TemplateEditor/hooks/usePredicateCreation';
import usePropertyShape from '@/components/Templates/TemplateEditor/hooks/usePropertyShape';
import FieldIssueText from '@/components/Templates/TemplateEditor/Inspector/FieldIssueText/FieldIssueText';
import InspectorField from '@/components/Templates/TemplateEditor/Inspector/InspectorField/InspectorField';
import InspectorSection from '@/components/Templates/TemplateEditor/Inspector/InspectorSection/InspectorSection';
import InspectorTextField from '@/components/Templates/TemplateEditor/Inspector/InspectorTextField/InspectorTextField';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import PredicatePicker from '@/components/Templates/TemplateEditor/PredicatePicker/PredicatePicker';
import RangePicker from '@/components/Templates/TemplateEditor/RangePicker/RangePicker';
import { MAX_LENGTH_INPUT } from '@/constants/misc';

type PropertyInspectorFormProps = {
    templateId: string;
    propertyKey: string;
};

/** Every setting of the selected property shape; edits go straight to the shared draft. */
const PropertyInspectorForm: FC<PropertyInspectorFormProps> = ({ templateId, propertyKey }) => {
    const { property, issues, update, setRange, canEdit } = usePropertyShape(templateId, propertyKey);
    const { select } = useEditorDispatch();
    const rangeClassId = property?.range.kind === 'class' ? property.range.class.id : undefined;
    const linkedTemplate = useEditorSelector(({ state, derived }) => {
        const linkedId = rangeClassId ? derived.templateByClass.get(rangeClassId) : undefined;
        return linkedId ? state.templates[linkedId] : undefined;
    });
    const { requestCreate, modal: createPredicateModal } = usePredicateCreation(templateId);

    if (!property) {
        return null;
    }

    const fieldId = (field: InspectorInputId) => inspectorFieldId(field, propertyKey);
    const coalesce = (field: string) => ({ coalesceKey: `${templateId}:${propertyKey}:${field}`, at: Date.now() });
    const hasPattern = isStringRange(property.range);
    const hasInclusiveRange = isNumberRange(property.range);
    const inclusiveIssue = issueForField(issues, 'minInclusive');
    const inclusiveIssueId = `${fieldId('minInclusive')}-issue`;

    return (
        <div className="flex flex-col">
            <InspectorSection title="Definition" issues={issuesForSection(issues, 'definition')}>
                <InspectorField
                    label={
                        <>
                            Property <PendingMarker entity={property.path} />
                        </>
                    }
                    htmlFor={fieldId('path')}
                    issue={issueForField(issues, 'path')}
                >
                    <PredicatePicker
                        value={property.path}
                        onChange={(predicate) => update({ path: predicate })}
                        onCreateRequest={(label) => requestCreate(label, propertyKey)}
                        isDisabled={!canEdit}
                        inputId={fieldId('path')}
                    />
                </InspectorField>

                <InspectorField
                    label={
                        <>
                            Value type <PendingMarker entity={rangeToRef(property.range)} />
                        </>
                    }
                    htmlFor={fieldId('range')}
                    hint={
                        linkedTemplate
                            ? undefined
                            : 'A literal datatype, or a class. Connect the property to a template on the canvas to use that template.'
                    }
                >
                    <RangePicker value={property.range} onChange={setRange} isDisabled={!canEdit} inputId={fieldId('range')} />
                    {linkedTemplate && (
                        <button
                            type="button"
                            className="inline-flex items-center gap-1 self-start text-xs text-accent-darker hover:underline"
                            onClick={() => select({ kind: 'template', id: linkedTemplate.id })}
                        >
                            Uses template {getTemplateLabel(linkedTemplate)}
                            <FontAwesomeIcon icon={faArrowRight} />
                        </button>
                    )}
                </InspectorField>

                <CardinalityPicker
                    minCount={property.minCount}
                    maxCount={property.maxCount}
                    onChange={(minCount, maxCount) => update({ minCount, maxCount })}
                    isDisabled={!canEdit}
                    id={fieldId('cardinality')}
                    errorMessage={issueForField(issues, 'cardinality')?.message}
                />
            </InspectorSection>

            <InspectorSection title="Help for users">
                <InspectorTextField
                    label="Placeholder"
                    id={fieldId('placeholder')}
                    hint="Shown inside the input when users fill in the template"
                    value={property.placeholder}
                    onChange={(value) => update({ placeholder: value }, coalesce('placeholder'))}
                    isReadOnly={!canEdit}
                    placeholder={canEdit ? 'e.g. Enter the sample size' : 'No placeholder'}
                    maxLength={MAX_LENGTH_INPUT}
                />

                <InspectorTextField
                    label="Description"
                    id={fieldId('description')}
                    value={property.description}
                    onChange={(value) => update({ description: value }, coalesce('description'))}
                    isReadOnly={!canEdit}
                    placeholder={canEdit ? 'Explain what this property captures' : 'No description'}
                    multiline
                />
            </InspectorSection>

            <InspectorSection title="Constraints" issues={issuesForSection(issues, 'constraints')}>
                {hasPattern && (
                    <InspectorTextField
                        label="Pattern"
                        id={fieldId('pattern')}
                        hint="Regular expression the value must match, e.g. ^[0-9]+$"
                        issue={issueForField(issues, 'pattern')}
                        value={property.pattern}
                        onChange={(value) => update({ pattern: value }, coalesce('pattern'))}
                        isReadOnly={!canEdit}
                        placeholder={canEdit ? '^…$' : 'No pattern'}
                        className="font-mono"
                    />
                )}

                {hasInclusiveRange && (
                    <div className="flex flex-col gap-1">
                        <div className="grid grid-cols-2 gap-2">
                            <InspectorTextField
                                label="Minimum value"
                                id={fieldId('minInclusive')}
                                isInvalid={!!inclusiveIssue}
                                describedBy={inclusiveIssue ? inclusiveIssueId : undefined}
                                value={property.minInclusive}
                                onChange={(value) => update({ minInclusive: value }, coalesce('minInclusive'))}
                                isReadOnly={!canEdit}
                                placeholder="none"
                                maxLength={MAX_LENGTH_INPUT}
                            />
                            <InspectorTextField
                                label="Maximum value"
                                id={fieldId('maxInclusive')}
                                isInvalid={!!inclusiveIssue}
                                describedBy={inclusiveIssue ? inclusiveIssueId : undefined}
                                value={property.maxInclusive}
                                onChange={(value) => update({ maxInclusive: value }, coalesce('maxInclusive'))}
                                isReadOnly={!canEdit}
                                placeholder="none"
                                maxLength={MAX_LENGTH_INPUT}
                            />
                        </div>
                        {inclusiveIssue && <FieldIssueText issue={inclusiveIssue} id={inclusiveIssueId} />}
                    </div>
                )}

                {!hasPattern && !hasInclusiveRange && (
                    <p className="m-0 text-xs text-muted">
                        No constraints for this value type. Text values can have a pattern, numbers a minimum and a maximum.
                    </p>
                )}
            </InspectorSection>

            {createPredicateModal}
        </div>
    );
};

export default PropertyInspectorForm;
