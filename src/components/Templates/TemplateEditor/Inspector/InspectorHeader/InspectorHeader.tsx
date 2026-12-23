import {
    faArrowLeft,
    faChevronLeft,
    faChevronRight,
    faExternalLinkAlt,
    faMinus,
    faTimes,
    faTrash,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip } from '@heroui/react';
import pluralize from 'pluralize';
import { FC } from 'react';

import CopyId from '@/components/CopyId/CopyId';
import DeletePropertyButton from '@/components/Templates/TemplateEditor/DeletePropertyButton/DeletePropertyButton';
import { firstIssueFieldId, templateLevelIssues } from '@/components/Templates/TemplateEditor/helpers/issueFields';
import { siblingProperty } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';
import { getTemplateLabel, isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { hasErrors } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';
import useCollapseTemplate from '@/components/Templates/TemplateEditor/hooks/useCollapseTemplate';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import InspectorAction, { INSPECTOR_ACTION_CLASSES } from '@/components/Templates/TemplateEditor/Inspector/InspectorAction/InspectorAction';
import InstanceCount from '@/components/Templates/TemplateEditor/Inspector/InstanceCount/InstanceCount';
import SystemTemplateBadge from '@/components/Templates/TemplateEditor/SystemTemplateBadge/SystemTemplateBadge';
import { NO_ISSUES } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';
import UnsavedChangesDot from '@/components/Templates/TemplateEditor/UnsavedChangesDot/UnsavedChangesDot';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type InspectorHeaderProps = {
    /** The template the inspector shows, or the one its property belongs to; null on the outline. */
    templateId: string | null;
    /** The property the inspector shows, if it shows one. */
    propertyKey: string | null;
    onClose: () => void;
};

/** Says what the inspector shows and where it sits, and holds every action on it: navigation, open page, removal, close. */
const InspectorHeader: FC<InspectorHeaderProps> = ({ templateId, propertyKey, onClose }) => {
    const { templates, rootId, dirtyIds, issuesByTemplate, isLocked, select, dispatch } = useTemplateEditor();
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const { collapse } = useCollapseTemplate();

    const template = templateId ? templates[templateId] : undefined;

    if (!templateId || !template) {
        return (
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <h3 className="m-0 text-lg font-semibold">Outline</h3>
                <InspectorAction label="Close inspector" icon={faTimes} onPress={onClose} />
            </div>
        );
    }

    const property = propertyKey ? template.properties.find((shape) => shape.key === propertyKey) : undefined;
    const isRoot = templateId === rootId;
    const locked = isLocked(templateId);
    const canEdit = isEditMode && !locked;
    const templateLabel = getTemplateLabel(template);
    const templateIssues = issuesByTemplate[templateId] ?? NO_ISSUES;
    const issues = property ? templateIssues.filter((issue) => issue.propertyKey === property.key) : templateLevelIssues(templateIssues);
    const isFailing = hasErrors(issues);

    const propertySelection = property ? ({ kind: 'property', templateId, key: property.key } as const) : null;
    const previous = siblingProperty(templates, propertySelection, -1);
    const next = siblingProperty(templates, propertySelection, 1);

    let eyebrow = isRoot ? 'Opened template' : 'Linked template';
    if (property) {
        eyebrow = 'Property';
    } else if (template.isNew) {
        eyebrow = 'New template';
    }
    const title = property ? (property.path?.label ?? 'No property chosen') : templateLabel;
    const isPlaceholderTitle = property ? !property.path : !template.label;
    // a predicate created in the editor has no id to hand out until it is saved
    const predicateId = property?.path && !isTemporaryId(property.path.id) ? property.path.id : null;

    const goToFirstIssue = () => {
        const fieldId = firstIssueFieldId(issues, property ? property.key : templateId);
        // focusing also scrolls the field into view
        document.getElementById(fieldId ?? '')?.focus();
    };

    return (
        <div className="flex flex-col gap-1 border-b border-border px-3 py-2">
            <div className="flex items-center gap-1">
                <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
                    <button type="button" className="shrink-0 hover:underline" onClick={() => select(null)}>
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-1.5" aria-hidden />
                        Outline
                    </button>
                    {property && (
                        <>
                            <FontAwesomeIcon icon={faChevronRight} className="shrink-0 text-[8px] text-muted" aria-hidden />
                            <button
                                type="button"
                                className="min-w-0 truncate hover:underline"
                                onClick={() => select({ kind: 'template', id: templateId })}
                            >
                                {templateLabel}
                            </button>
                        </>
                    )}
                </nav>
                <div className="ml-auto flex shrink-0 items-center gap-0.5">
                    {property ? (
                        <>
                            {template.properties.length > 1 && (
                                <>
                                    <InspectorAction
                                        label="Previous property"
                                        icon={faChevronLeft}
                                        isDisabled={!previous}
                                        onPress={() => previous && select(previous)}
                                    />
                                    <InspectorAction
                                        label="Next property"
                                        icon={faChevronRight}
                                        isDisabled={!next}
                                        onPress={() => next && select(next)}
                                    />
                                </>
                            )}
                            {predicateId && (
                                <InspectorAction
                                    label="Open property page"
                                    icon={faExternalLinkAlt}
                                    href={reverse(ROUTES.PROPERTY, { id: predicateId })}
                                />
                            )}
                            {canEdit && (
                                <DeletePropertyButton templateId={templateId} propertyKey={property.key} className={INSPECTOR_ACTION_CLASSES} />
                            )}
                        </>
                    ) : (
                        <>
                            {!template.isNew && (
                                <InspectorAction
                                    label="Open template page"
                                    icon={faExternalLinkAlt}
                                    href={reverse(ROUTES.TEMPLATE, { id: templateId })}
                                />
                            )}
                            {!isRoot && template.isNew && isEditMode && (
                                <InspectorAction
                                    label="Discard this template"
                                    icon={faTrash}
                                    isDestructive
                                    onPress={() => dispatch({ type: 'template/removeFromCanvas', id: templateId })}
                                />
                            )}
                            {!isRoot && !template.isNew && (
                                <InspectorAction label="Collapse (hide from the canvas)" icon={faMinus} onPress={() => collapse(templateId)} />
                            )}
                        </>
                    )}
                    <InspectorAction label="Close inspector" icon={faTimes} onPress={onClose} />
                </div>
            </div>
            <div className="flex flex-col">
                <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm text-muted">{eyebrow}</span>
                    {!property && <InstanceCount templateId={templateId} />}
                </div>
                <div className="flex min-w-0 items-center gap-2">
                    <h3 className={`m-0 min-w-0 truncate text-lg font-semibold ${isPlaceholderTitle ? 'italic text-muted' : ''}`} title={title}>
                        {title}
                    </h3>
                    {!property && template.isNew && (
                        <Chip size="sm" variant="soft" color="warning" className="shrink-0">
                            New
                        </Chip>
                    )}
                    {!property && !template.isNew && dirtyIds.includes(templateId) && <UnsavedChangesDot />}
                    {locked && isEditMode && <SystemTemplateBadge />}
                    {issues.length > 0 && (
                        <button
                            type="button"
                            onClick={goToFirstIssue}
                            title="Go to the first one"
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                isFailing ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'
                            }`}
                        >
                            <FontAwesomeIcon icon={faTriangleExclamation} />
                            {pluralize(isFailing ? 'problem' : 'warning', issues.length, true)}
                        </button>
                    )}
                    {predicateId && (
                        <span className="ml-auto flex shrink-0">
                            <CopyId id={predicateId} text="property ID" size="xs" />
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default InspectorHeader;
