import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button } from '@heroui/react';
import pluralize from 'pluralize';
import { FC } from 'react';
import { MultiValue } from 'react-select';

import Autocomplete from '@/components/Autocomplete/Autocomplete';
import { OptionType } from '@/components/Autocomplete/types';
import ProvenanceBox from '@/components/ItemMetadata/ProvenanceBox';
import ClassPicker from '@/components/Templates/TemplateEditor/ClassPicker/ClassPicker';
import FormattedLabelEditor from '@/components/Templates/TemplateEditor/FormattedLabelEditor/FormattedLabelEditor';
import { MAX_DESCRIPTION_LENGTH } from '@/components/Templates/TemplateEditor/helpers/constants';
import {
    inspectorFieldId,
    type InspectorInputId,
    issueForField,
    issuesForSection,
    templateLevelIssues,
} from '@/components/Templates/TemplateEditor/helpers/issueFields';
import { toEntityRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import useCanvasCommands from '@/components/Templates/TemplateEditor/hooks/useCanvasCommands';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useSystemClassGuard from '@/components/Templates/TemplateEditor/hooks/useSystemClassGuard';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import FieldIssueText from '@/components/Templates/TemplateEditor/Inspector/FieldIssueText/FieldIssueText';
import InspectorField from '@/components/Templates/TemplateEditor/Inspector/InspectorField/InspectorField';
import InspectorSection from '@/components/Templates/TemplateEditor/Inspector/InspectorSection/InspectorSection';
import InspectorSwitch from '@/components/Templates/TemplateEditor/Inspector/InspectorSwitch/InspectorSwitch';
import InspectorTextField from '@/components/Templates/TemplateEditor/Inspector/InspectorTextField/InspectorTextField';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';
import { MAX_LENGTH_INPUT } from '@/constants/misc';

const SUGGESTED_FOR_FIELDS = [
    {
        key: 'researchFields',
        label: 'Research fields',
        noun: 'research fields',
        classId: CLASSES.RESEARCH_FIELD,
        hint: 'The template is suggested in papers of these research fields.',
    },
    {
        key: 'researchProblems',
        label: 'Research problems',
        noun: 'research problems',
        classId: CLASSES.PROBLEM,
        hint: 'The template is suggested in papers addressing these research problems.',
    },
] as const;

type TemplateInspectorFormProps = {
    templateId: string;
};

/** Every setting of the selected template; the only place, with the canvas, where they are edited. */
const TemplateInspectorForm: FC<TemplateInspectorFormProps> = ({ templateId }) => {
    const { draft, update, setProvenance, issues, canEdit } = useTemplateDraft(templateId);
    const rootId = useEditorSelector(({ state }) => state.rootId);
    const isCurationAllowed = useEditorSelector(({ derived }) => derived.isCurationAllowed);
    const { canUseClass } = useSystemClassGuard();
    const { addProperty } = useCanvasCommands();

    if (!draft) {
        return null;
    }

    const isRoot = templateId === rootId;
    const ownIssues = templateLevelIssues(issues);
    const propertiesIssue = issueForField(ownIssues, 'properties');
    const fieldId = (field: InspectorInputId) => inspectorFieldId(field, templateId);
    const coalesce = (field: string) => ({ coalesceKey: `${templateId}:${field}`, at: Date.now() });
    const { researchFields, researchProblems } = draft.relations;
    const suggestedFor = [
        researchFields.length > 0 && pluralize('research field', researchFields.length, true),
        researchProblems.length > 0 && pluralize('research problem', researchProblems.length, true),
    ].filter(Boolean);
    // ProvenanceBox offers the change to curators only, and stores it right away
    const showProvenance =
        isRoot && !draft.isNew && ((canEdit && isCurationAllowed) || draft.observatories.length > 0 || draft.organizations.length > 0);

    const addFirstProperty = () => {
        const key = addProperty(templateId);
        if (key) {
            // the property form replaces this one on the next render: its predicate picker is where the user continues
            requestAnimationFrame(() => document.getElementById(inspectorFieldId('path', key))?.focus());
        }
    };

    return (
        <div className="flex flex-col">
            <InspectorSection title="Identity" issues={issuesForSection(ownIssues, 'identity')}>
                <InspectorTextField
                    label="Name"
                    id={fieldId('label')}
                    issue={issueForField(ownIssues, 'label')}
                    value={draft.label}
                    onChange={(value) => update({ label: value }, coalesce('label'))}
                    isReadOnly={!canEdit}
                    maxLength={MAX_LENGTH_INPUT}
                />

                <InspectorField
                    label={
                        <>
                            Target class <PendingMarker entity={draft.targetClass} />
                        </>
                    }
                    htmlFor={fieldId('targetClass')}
                    issue={issueForField(ownIssues, 'targetClass')}
                >
                    <ClassPicker
                        value={draft.targetClass}
                        onChange={(cls) => {
                            if (cls && canUseClass(cls.id)) {
                                update({ targetClass: cls });
                            }
                        }}
                        placeholder={canEdit ? 'Select or type to enter a class' : 'No class'}
                        isDisabled={!canEdit}
                        size="sm"
                        inputId={fieldId('targetClass')}
                        showActions
                    />
                </InspectorField>

                <InspectorTextField
                    label="Description"
                    id={fieldId('description')}
                    hint={canEdit ? `${draft.description.length}/${MAX_DESCRIPTION_LENGTH}` : undefined}
                    value={draft.description}
                    onChange={(value) => update({ description: value }, coalesce('description'))}
                    isReadOnly={!canEdit}
                    placeholder={canEdit ? 'What is this template for?' : 'No description'}
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    multiline
                />
            </InspectorSection>

            {/* the properties themselves are on the canvas: the inspector only speaks up while there are none */}
            {canEdit && draft.properties.length === 0 && (
                <InspectorSection title="Properties" issues={issuesForSection(ownIssues, 'properties')}>
                    {propertiesIssue && <FieldIssueText issue={propertiesIssue} />}
                    <Button id={fieldId('properties')} size="sm" variant="secondary" onPress={addFirstProperty} className="self-start">
                        <FontAwesomeIcon icon={faPlus} /> Add property
                    </Button>
                </InspectorSection>
            )}

            <InspectorSection title="Behaviour" issues={issuesForSection(ownIssues, 'behaviour')}>
                <InspectorSwitch
                    label="Strict template"
                    description="Users cannot add other properties"
                    isSelected={draft.isClosed}
                    onChange={(isSelected) => update({ isClosed: isSelected })}
                    isDisabled={!canEdit}
                />
                <InspectorSwitch
                    label="Formatted label"
                    description="Shown instead of the resource label"
                    isSelected={draft.hasLabelFormat}
                    onChange={(isSelected) => update({ hasLabelFormat: isSelected })}
                    isDisabled={!canEdit}
                />
                {draft.hasLabelFormat && <FormattedLabelEditor templateId={templateId} inputId={fieldId('formattedLabel')} />}
            </InspectorSection>

            <InspectorSection
                title="Suggested for"
                collapsible={{ defaultExpanded: suggestedFor.length > 0, summary: suggestedFor.join(', ') || 'No research field or problem' }}
            >
                {SUGGESTED_FOR_FIELDS.map(({ key, label, noun, classId, hint }) => (
                    <InspectorField key={key} label={label} htmlFor={fieldId(key)} hint={hint}>
                        <Autocomplete
                            entityType={ENTITIES.RESOURCE}
                            includeClasses={[classId]}
                            placeholder={canEdit ? `Select ${noun}` : `No ${noun}`}
                            onChange={(selected: MultiValue<OptionType>) =>
                                update({ relations: { ...draft.relations, [key]: (selected ?? []).map(toEntityRef) } })
                            }
                            value={draft.relations[key] as OptionType[]}
                            allowCreate={false}
                            isDisabled={!canEdit}
                            isClearable
                            isMulti
                            size="sm"
                            inputId={fieldId(key)}
                            enableExternalSources={false}
                        />
                    </InspectorField>
                ))}
            </InspectorSection>

            {showProvenance && (
                <InspectorSection title="Provenance">
                    <div className="flex flex-wrap items-center gap-2">
                        <ProvenanceBox
                            item={{ id: templateId, observatories: draft.observatories, organizations: draft.organizations }}
                            editMode={canEdit}
                            updateCallBack={setProvenance}
                        />
                    </div>
                </InspectorSection>
            )}
        </div>
    );
};

export default TemplateInspectorForm;
