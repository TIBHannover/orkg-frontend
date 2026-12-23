import { faMinus, faSitemap, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Tooltip } from '@heroui/react';
import { reorderList, useSortableList } from '@orkg/pragmatic-dnd-hooks';
import { type NodeProps, NodeToolbar, Position, useUpdateNodeInternals } from '@xyflow/react';
import { FC, memo, useEffect } from 'react';

import type { TemplateNodeType } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import useCollapseTemplate from '@/components/Templates/TemplateEditor/hooks/useCollapseTemplate';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import usePredicateCreation from '@/components/Templates/TemplateEditor/hooks/usePredicateCreation';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import useTemplateExpansion from '@/components/Templates/TemplateEditor/hooks/useTemplateExpansion';
import AddPropertyRow from '@/components/Templates/TemplateEditor/TemplateNode/AddPropertyRow/AddPropertyRow';
import NodeFooter from '@/components/Templates/TemplateEditor/TemplateNode/NodeFooter/NodeFooter';
import NodeHeader from '@/components/Templates/TemplateEditor/TemplateNode/NodeHeader/NodeHeader';
import PropertyRow from '@/components/Templates/TemplateEditor/TemplateNode/PropertyRow/PropertyRow';
import TargetClassRow from '@/components/Templates/TemplateEditor/TemplateNode/TargetClassRow/TargetClassRow';

const TemplateNode: FC<NodeProps<TemplateNodeType>> = ({ id, selected, data, width, height }) => {
    const { templateId } = data;
    // React Flow keeps a node hidden (`visibility: hidden`) until it has measured it; until then the size it
    // passes is 0. A popover trigger that mounts inside a hidden node is reported by React Aria as not focusable
    // (a check made once, on mount, in development), so the rows get their popovers once the node shows.
    const isNodeShown = !!width && !!height;
    const { draft, issues, canEdit } = useTemplateDraft(templateId);
    const { dispatch } = useEditorDispatch();
    const rootId = useEditorSelector(({ state }) => state.rootId);
    const selectedPropertyKey = useEditorSelector(({ state }) =>
        state.ui.selection?.kind === 'property' && state.ui.selection.templateId === templateId ? state.ui.selection.key : null,
    );
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const { isExpanded, expand } = useTemplateExpansion(templateId);
    const { collapse } = useCollapseTemplate();
    const { requestCreate, modal: createPredicateModal } = usePredicateCreation(templateId);
    const updateNodeInternals = useUpdateNodeInternals();

    const properties = draft?.properties ?? [];
    // handles move when rows are added, removed, reordered or change kind
    const handleSignature = properties.map((property) => `${property.key}:${property.range.kind}`).join('|');
    useEffect(() => {
        updateNodeInternals(id);
    }, [handleSignature, id, updateNodeInternals]);

    const { instanceId, moveItem } = useSortableList({
        itemCount: properties.length,
        onReorder: (event) =>
            dispatch({ type: 'property/reorder', templateId, keys: reorderList(properties, event).map((property) => property.key) }),
    });

    if (!draft) {
        return null;
    }

    const isRoot = templateId === rootId;
    const errorCount = issues.filter((issue) => issue.level === 'error').length;

    let borderClass = 'border-secondary';
    if (selected) {
        borderClass = 'border-accent shadow-lg';
    } else if (errorCount > 0) {
        borderClass = 'border-danger/70';
    }

    return (
        <div
            className={`w-[440px] rounded-lg border-2 bg-surface shadow-md transition-shadow ${borderClass} ${draft.isNew ? 'border-dashed' : ''}`}
            data-testid={`template-node-${templateId}`}
            data-tour={isRoot ? 'template-node-root' : undefined}
        >
            {isEditMode && (!isExpanded || !isRoot) && (
                <NodeToolbar
                    isVisible={selected}
                    position={Position.Top}
                    offset={8}
                    className="flex gap-1 rounded-md border border-border bg-surface p-1 shadow"
                >
                    {!isExpanded && (
                        <Tooltip delay={300}>
                            <Button size="sm" variant="ghost" className="!h-7" onPress={() => expand()}>
                                <FontAwesomeIcon icon={faSitemap} /> Expand
                            </Button>
                            <Tooltip.Content>Show the templates this one links to</Tooltip.Content>
                        </Tooltip>
                    )}
                    {!isRoot && (
                        <Tooltip delay={300}>
                            <Button
                                size="sm"
                                variant="ghost"
                                className={`!h-7 ${draft.isNew ? 'text-danger' : ''}`}
                                onPress={() => (draft.isNew ? dispatch({ type: 'template/removeFromCanvas', id: templateId }) : collapse(templateId))}
                            >
                                <FontAwesomeIcon icon={draft.isNew ? faTrash : faMinus} /> {draft.isNew ? 'Discard' : 'Collapse'}
                            </Button>
                            <Tooltip.Content>
                                {draft.isNew
                                    ? 'Discard this unsaved template'
                                    : 'Hide this template and what only it links to (the template itself is kept)'}
                            </Tooltip.Content>
                        </Tooltip>
                    )}
                </NodeToolbar>
            )}
            <NodeHeader templateId={templateId} isRoot={isRoot} />
            <TargetClassRow templateId={templateId} isNodeShown={isNodeShown} />
            <div className="flex flex-col" role="list" aria-label="Properties">
                {properties.map((property, index) => (
                    <PropertyRow
                        key={property.key}
                        templateId={templateId}
                        propertyKey={property.key}
                        index={index}
                        instanceId={instanceId}
                        moveItem={moveItem}
                        isSelected={selectedPropertyKey === property.key}
                        isNodeShown={isNodeShown}
                        onCreatePredicateRequest={requestCreate}
                    />
                ))}
                {properties.length === 0 && (
                    <div className="px-3 py-3 text-center text-xs text-muted">
                        {canEdit ? 'No properties yet — add the first one below.' : 'This template has no properties.'}
                    </div>
                )}
            </div>
            {canEdit && <AddPropertyRow templateId={templateId} onCreatePredicateRequest={requestCreate} />}
            <NodeFooter templateId={templateId} />
            {createPredicateModal}
        </div>
    );
};

export default memo(TemplateNode);
