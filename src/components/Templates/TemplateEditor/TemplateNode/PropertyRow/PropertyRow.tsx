import { faEye, faGripVertical, faLink, faMinus, faSpinner, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, ListBox, Popover, Tooltip } from '@heroui/react';
import { DropIndicator, type MoveItem, useSortableItem } from '@orkg/pragmatic-dnd-hooks';
import { Handle, Position } from '@xyflow/react';
import { FC, memo, useState } from 'react';

import DescriptionPopover from '@/components/DescriptionPopover/DescriptionPopover';
import CardinalityPicker from '@/components/Templates/TemplateEditor/CardinalityPicker/CardinalityPicker';
import DeletePropertyButton from '@/components/Templates/TemplateEditor/DeletePropertyButton/DeletePropertyButton';
import EntityKindBadge from '@/components/Templates/TemplateEditor/EntityKindBadge/EntityKindBadge';
import isBackgroundClick from '@/components/Templates/TemplateEditor/helpers/canvasClicks';
import { sourceHandleId } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import { formatCardinality } from '@/components/Templates/TemplateEditor/helpers/draftChanges';
import { issueForField } from '@/components/Templates/TemplateEditor/helpers/issueFields';
import { isPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { getRangeBadge, rangeToRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useCollapseTemplate from '@/components/Templates/TemplateEditor/hooks/useCollapseTemplate';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useOverlayPortalTarget from '@/components/Templates/TemplateEditor/hooks/useOverlayPortalTarget';
import usePropertyShape from '@/components/Templates/TemplateEditor/hooks/usePropertyShape';
import useTemplateForClass from '@/components/Templates/TemplateEditor/hooks/useTemplateForClass';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import PredicatePicker from '@/components/Templates/TemplateEditor/PredicatePicker/PredicatePicker';
import RangePicker from '@/components/Templates/TemplateEditor/RangePicker/RangePicker';
import { useCanvasDialogs } from '@/components/Templates/TemplateEditor/TemplateWorkspace/CanvasDialogsContext';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';

/**
 * The quick-edit popovers open a react-select menu the moment they mount. HeroUI's enter animation
 * (a transform, plus `will-change: transform`) would make that menu measure itself relative to the
 * popover and flip above it, so these popovers appear without animation.
 */
const QUICK_EDIT_POPOVER_CLASSES = 'animate-none will-change-auto';

const CARDINALITY_CHIP_CLASSES = 'nodrag shrink-0 rounded px-1 font-mono text-[11px] text-muted';

const RANGE_CHIP_BASE_CLASSES =
    'nodrag inline-flex max-w-[130px] shrink-0 items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-1.5 text-[11px] leading-4';

const RANGE_CHIP_CLASSES: Record<'C' | 'L' | 'R' | 'none', string> = {
    C: 'border-accent/40 bg-accent/10 text-accent-darker',
    L: 'border-secondary/40 bg-secondary/10 text-secondary-darker',
    R: 'border-foreground/30 bg-foreground/5 text-foreground',
    none: 'border-dashed border-border text-muted',
};

// the side affordance hangs outside the node's right edge
const SIDE_AFFORDANCE_CLASSES =
    'nodrag absolute -right-[13px] top-1/2 z-10 -translate-y-1/2 translate-x-full rounded-full border bg-surface px-1.5 text-[10px] leading-4 shadow-sm';

/*
 * `Popover.Trigger` renders the element that is pressed: a focusable `div` with `role="button"`. The chips
 * below are that element themselves, not a `<button>` inside it: that is a button in a button, and two stops
 * in the tab order for one chip.
 */

type PropertyRowProps = {
    templateId: string;
    propertyKey: string;
    index: number;
    instanceId: symbol;
    moveItem: MoveItem;
    isSelected: boolean;
    /** The node is on screen (see `TemplateNode`): only then do the chips get their popovers. */
    isNodeShown: boolean;
    /** Called with the typed label and this row's key when the user wants a predicate that does not exist yet. */
    onCreatePredicateRequest: (label: string, key: string) => void;
};

const PropertyRow: FC<PropertyRowProps> = ({
    templateId,
    propertyKey,
    index,
    instanceId,
    moveItem,
    isSelected,
    isNodeShown,
    onCreatePredicateRequest,
}) => {
    const { property, issues, update, setRange, canEdit } = usePropertyShape(templateId, propertyKey);
    const { dispatch, select } = useEditorDispatch();
    const rootId = useEditorSelector(({ state }) => state.rootId);
    const { collapse } = useCollapseTemplate();
    const { openNewTemplateDialog, openExistingTemplateDialog } = useCanvasDialogs();
    const [isEditingPredicate, setIsEditingPredicate] = useState(false);
    const [isRangeOpen, setIsRangeOpen] = useState(false);
    // menus of the pickers must live inside the dialog hosting them (React Aria makes everything else inert)
    const { ref: predicatePortalRef, portalTarget: predicatePortalTarget } = useOverlayPortalTarget();
    const { ref: rangePortalRef, portalTarget: rangePortalTarget } = useOverlayPortalTarget();
    const [isCardinalityOpen, setIsCardinalityOpen] = useState(false);
    const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);

    const { elementRef, dragHandleRef, dragHandleProps, isDragging, closestEdge } = useSortableItem({
        instanceId,
        index,
        isDisabled: !canEdit,
        moveItem,
        dragHandleLabel: 'Drag to reorder property',
        previewOffset: 'preserve-offset-on-source',
        renderDragPreview: ({ container }) => {
            const preview = document.createElement('div');
            preview.className = 'rounded border border-border bg-surface px-3 py-1 text-sm shadow-md';
            preview.textContent = property?.path?.label ?? 'Property';
            container.appendChild(preview);
        },
    });

    // the template on the canvas describing the class of this row's range, if any
    const rangeClassId = property?.range.kind === 'class' ? property.range.class.id : null;
    const ownerId = useEditorSelector(({ derived }) => (rangeClassId ? derived.templateByClass.get(rangeClassId) : undefined));
    const linkedTemplate = useEditorSelector(({ state }) => (ownerId && ownerId !== templateId ? state.templates[ownerId] : undefined));
    // a class range with no template on the canvas: look up whether one exists in the backend
    const unlinkedClassId = rangeClassId && rangeClassId !== CLASSES.RESOURCE && !ownerId ? rangeClassId : null;
    const { template: existingTemplate, isLoading: isLookingUpTemplate } = useTemplateForClass(unlinkedClassId);

    if (!property) {
        return null;
    }

    const rangeRef = rangeToRef(property.range);
    const badge = getRangeBadge(property.range);
    const isPathPending = isPendingRef(property.path);
    const errors = issues.filter((issue) => issue.level === 'error');
    const isClassRange = property.range.kind === 'class';
    const showSourceHandle = property.range.kind !== 'datatype';
    const linkFrom = { templateId, key: propertyKey };

    const cardinalityLabel = formatCardinality(property.minCount, property.maxCount);
    const rangeChipClasses = `${RANGE_CHIP_BASE_CLASSES} ${RANGE_CHIP_CLASSES[badge ?? 'none']}`;
    const rangeChipTitle = rangeRef ? `Type: ${rangeRef.label}` : 'Value type';
    const rangeChipContent = (
        <>
            {badge ? <EntityKindBadge kind={badge} /> : <span className="w-1" />}
            <span className="truncate">{rangeRef?.label ?? 'type'}</span>
            <PendingMarker entity={rangeRef} />
        </>
    );

    const selectRow = () => select({ kind: 'property', templateId, key: propertyKey });

    const showExistingTemplate = () => {
        if (existingTemplate) {
            dispatch({ type: 'template/addExisting', template: existingTemplate, linkFrom });
        }
    };

    let sideAffordance: React.ReactNode = null;
    if (linkedTemplate && linkedTemplate.id !== rootId) {
        sideAffordance = (
            <button
                type="button"
                className={`${SIDE_AFFORDANCE_CLASSES} border-border text-muted hover:border-secondary-solid hover:bg-secondary-solid hover:text-white`}
                title={`Collapse "${getTemplateLabel(linkedTemplate)}": hide it and what only it links to`}
                aria-label={`Collapse ${linkedTemplate.label || 'template'}`}
                onClick={() => collapse(linkedTemplate.id)}
            >
                <FontAwesomeIcon icon={faMinus} />
            </button>
        );
    } else if (unlinkedClassId) {
        if (isLookingUpTemplate) {
            sideAffordance = (
                <span className={`${SIDE_AFFORDANCE_CLASSES} border-border text-muted`} title={`Looking up the template of ${rangeRef?.label}…`}>
                    <FontAwesomeIcon icon={faSpinner} spin />
                </span>
            );
        } else if (existingTemplate) {
            sideAffordance = (
                <button
                    type="button"
                    className={`${SIDE_AFFORDANCE_CLASSES} border-accent text-accent-darker hover:bg-accent hover:text-accent-foreground`}
                    title={`"${existingTemplate.label}" describes ${rangeRef?.label} — click to show it on the canvas`}
                    onClick={showExistingTemplate}
                >
                    <FontAwesomeIcon icon={faEye} className="mr-1" />
                    Show template
                </button>
            );
        } else if (canEdit && isNodeShown) {
            sideAffordance = (
                <Popover isOpen={isTemplateMenuOpen} onOpenChange={setIsTemplateMenuOpen}>
                    <Popover.Trigger
                        className={`${SIDE_AFFORDANCE_CLASSES} border-dashed border-accent text-accent-darker hover:bg-accent hover:text-accent-foreground`}
                        title={`No template describes ${rangeRef?.label} yet — create or link one`}
                        onClick={selectRow}
                    >
                        + template
                    </Popover.Trigger>
                    <Popover.Content placement="right">
                        <Popover.Dialog className="nodrag nopan p-1">
                            <ListBox
                                aria-label="Template for this class"
                                onAction={(key) => {
                                    // a popover outranks every modal: the menu leaves before the dialog opens
                                    setIsTemplateMenuOpen(false);
                                    if (key === 'new') {
                                        openNewTemplateDialog({ linkFrom, classHint: rangeRef });
                                    } else {
                                        openExistingTemplateDialog({ linkFrom, classHint: rangeRef });
                                    }
                                }}
                            >
                                <ListBox.Item id="new" textValue="Create a template">
                                    Create a template for {rangeRef?.label}
                                </ListBox.Item>
                                <ListBox.Item id="existing" textValue="Link an existing template">
                                    Link an existing template…
                                </ListBox.Item>
                            </ListBox>
                        </Popover.Dialog>
                    </Popover.Content>
                </Popover>
            );
        }
    }

    return (
        <div
            ref={elementRef}
            style={{ opacity: isDragging ? 0.4 : 1 }}
            className={`relative border-b border-border last:border-b-0 ${isSelected ? 'bg-accent/10' : 'hover:bg-surface-secondary'}`}
            data-property-row={propertyKey}
            role="listitem"
            // controls and portaled content select the row themselves when they mean to
            onClick={(event) => {
                if (isBackgroundClick(event)) {
                    selectRow();
                }
            }}
        >
            <div className="flex min-h-9 items-center gap-1.5 py-1 pl-1.5 pr-3 text-sm">
                {canEdit ? (
                    <span
                        ref={dragHandleRef}
                        {...dragHandleProps}
                        className="nodrag shrink-0 cursor-grab px-0.5 text-muted/60 hover:text-muted"
                        aria-hidden
                    >
                        <FontAwesomeIcon icon={faGripVertical} className="text-xs" />
                    </span>
                ) : (
                    <span className="w-2 shrink-0" />
                )}

                {isEditingPredicate ? (
                    <div ref={predicatePortalRef} className="nodrag nopan nowheel min-w-0 grow">
                        <PredicatePicker
                            value={property.path}
                            onChange={(predicate) => {
                                update({ path: predicate });
                                setIsEditingPredicate(false);
                            }}
                            onCreateRequest={(label) => {
                                onCreatePredicateRequest(label, propertyKey);
                                setIsEditingPredicate(false);
                            }}
                            onCancel={() => setIsEditingPredicate(false)}
                            autoFocus
                            menuPortalTarget={predicatePortalTarget}
                        />
                    </div>
                ) : (
                    <button
                        type="button"
                        className={`nodrag min-w-0 grow truncate rounded px-1 text-left ${canEdit ? 'hover:bg-black/5 dark:hover:bg-white/10' : 'cursor-default'} ${
                            !property.path ? 'italic text-muted' : ''
                        }`}
                        onClick={() => {
                            if (canEdit) {
                                selectRow();
                                setIsEditingPredicate(true);
                            }
                        }}
                        title={canEdit ? 'Click to change the property' : property.path?.label}
                    >
                        {!property.path && 'Choose a property…'}
                        {property.path && (canEdit || isPathPending) && property.path.label}
                        {property.path && !canEdit && !isPathPending && (
                            <DescriptionPopover id={property.path.id} _class={ENTITIES.PREDICATE} showURL disabled={!isNodeShown}>
                                {property.path.label}
                            </DescriptionPopover>
                        )}
                    </button>
                )}
                {!isEditingPredicate && <PendingMarker entity={property.path} className="text-muted" />}

                {/* cardinality chip: selecting the row brings the property into the inspector, the popover is the quick edit.
                    In view mode, and until the node is shown, the chip is plain text. */}
                {canEdit && isNodeShown ? (
                    <Popover isOpen={isCardinalityOpen} onOpenChange={setIsCardinalityOpen}>
                        <Popover.Trigger
                            className={`${CARDINALITY_CHIP_CLASSES} hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10`}
                            title="Cardinality"
                            onClick={selectRow}
                        >
                            {cardinalityLabel}
                        </Popover.Trigger>
                        <Popover.Content placement="bottom" className={QUICK_EDIT_POPOVER_CLASSES}>
                            <Popover.Dialog className="nodrag nopan nowheel w-[300px] p-3">
                                <CardinalityPicker
                                    minCount={property.minCount}
                                    maxCount={property.maxCount}
                                    onChange={(minCount, maxCount) => update({ minCount, maxCount })}
                                    id={`node-${propertyKey}-cardinality`}
                                    size="sm"
                                    errorMessage={issueForField(issues, 'cardinality')?.message}
                                />
                            </Popover.Dialog>
                        </Popover.Content>
                    </Popover>
                ) : (
                    <span className={CARDINALITY_CHIP_CLASSES} title="Cardinality">
                        {cardinalityLabel}
                    </span>
                )}

                {/* range chip */}
                {canEdit && isNodeShown ? (
                    <Popover isOpen={isRangeOpen} onOpenChange={setIsRangeOpen}>
                        <Popover.Trigger
                            className={`${rangeChipClasses} hover:brightness-95`}
                            title={rangeRef ? rangeChipTitle : 'Set the value type'}
                            onClick={selectRow}
                        >
                            {rangeChipContent}
                        </Popover.Trigger>
                        <Popover.Content placement="bottom" className={QUICK_EDIT_POPOVER_CLASSES}>
                            <Popover.Dialog className="nodrag nopan nowheel w-[420px] p-3">
                                <div ref={rangePortalRef} className="mb-2 text-xs font-semibold text-muted">
                                    Value type
                                </div>
                                <RangePicker
                                    value={property.range}
                                    onChange={(range) => {
                                        setRange(range);
                                        setIsRangeOpen(false);
                                    }}
                                    // the class confirmation dialog takes over, like creating a property does
                                    onCreateStart={() => setIsRangeOpen(false)}
                                    showActions={false}
                                    autoFocus
                                    menuPortalTarget={rangePortalTarget}
                                />
                                {isClassRange && (
                                    <div className="mt-2 flex flex-wrap gap-1">
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            className="!h-7 text-xs"
                                            onPress={() => {
                                                setIsRangeOpen(false);
                                                openExistingTemplateDialog({ linkFrom, classHint: rangeRef });
                                            }}
                                        >
                                            <FontAwesomeIcon icon={faLink} /> Link a template
                                        </Button>
                                    </div>
                                )}
                            </Popover.Dialog>
                        </Popover.Content>
                    </Popover>
                ) : (
                    <span className={rangeChipClasses} title={rangeChipTitle}>
                        {rangeChipContent}
                    </span>
                )}

                {issues.length > 0 && (
                    <Tooltip delay={0}>
                        <Tooltip.Trigger>
                            <span className={`shrink-0 text-xs ${errors.length ? 'text-danger' : 'text-warning'}`} aria-label="Problems">
                                <FontAwesomeIcon icon={faTriangleExclamation} />
                            </span>
                        </Tooltip.Trigger>
                        <Tooltip.Content>
                            <ul className="list-disc pl-4 text-xs">
                                {issues.map((issue) => (
                                    <li key={issue.code}>{issue.message}</li>
                                ))}
                            </ul>
                        </Tooltip.Content>
                    </Tooltip>
                )}

                {canEdit && (
                    // only shown while the row is hovered or focused, and for as long as its confirmation is open
                    <DeletePropertyButton
                        templateId={templateId}
                        propertyKey={propertyKey}
                        className="nodrag !h-6 !w-6 !min-w-6 shrink-0 text-xs text-muted opacity-0 transition hover:text-danger focus-visible:opacity-100 aria-expanded:opacity-100 [[data-property-row]:hover_&]:opacity-100"
                        dialogClassName="nodrag nopan"
                    />
                )}
            </div>

            {sideAffordance}

            {showSourceHandle && (
                <Handle
                    type="source"
                    position={Position.Right}
                    id={sourceHandleId(propertyKey)}
                    isConnectable={canEdit}
                    className={`!-right-[7px] !size-3 !rounded-full !border-2 !border-background ${isClassRange ? '!bg-accent' : '!bg-muted'}`}
                    title={canEdit ? 'Drag to a template to use it as the type' : undefined}
                    data-tour="property-handle"
                />
            )}
            {closestEdge && <DropIndicator edge={closestEdge} gap="0px" className="text-accent" />}
        </div>
    );
};

export default memo(PropertyRow);
