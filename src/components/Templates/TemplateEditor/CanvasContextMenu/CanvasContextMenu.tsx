import {
    faExternalLinkAlt,
    faLink,
    faLinkSlash,
    faMagnifyingGlassMinus,
    faMinus,
    faPen,
    faPlus,
    faShapes,
    faSitemap,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ListBox } from '@heroui/react';
import type { XYPosition } from '@xyflow/react';
import { FC, ReactNode } from 'react';

import CanvasMenu from '@/components/Templates/TemplateEditor/CanvasMenu/CanvasMenu';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useAutoLayout from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';
import useCanvasCommands from '@/components/Templates/TemplateEditor/hooks/useCanvasCommands';
import useCollapseTemplate from '@/components/Templates/TemplateEditor/hooks/useCollapseTemplate';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import { useCanvasDialogs } from '@/components/Templates/TemplateEditor/TemplateWorkspace/CanvasDialogsContext';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

export type CanvasContextMenuState = {
    /** Position inside the canvas container (px). */
    x: number;
    y: number;
    /** The same point in flow coordinates (used to place new templates). */
    flowPosition: XYPosition;
    target: { kind: 'pane' } | { kind: 'node'; templateId: string } | { kind: 'edge'; templateId: string; propertyKey: string };
};

type CanvasContextMenuProps = {
    state: CanvasContextMenuState;
    onClose: () => void;
};

type Item = { id: string; label: ReactNode; icon: typeof faPlus; danger?: boolean; action: () => void };

/** Right-click menu of the canvas, a template node or a wire. */
const CanvasContextMenu: FC<CanvasContextMenuProps> = ({ state, onClose }) => {
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const { state: editor, templates, rootId, dispatch, select, isLocked } = useTemplateEditor();
    const { collapse } = useCollapseTemplate();
    const { addProperty } = useCanvasCommands();
    const { runLayout, fitAll, focusTemplate } = useAutoLayout();
    const { openNewTemplateDialog, openExistingTemplateDialog } = useCanvasDialogs();

    const items: Item[] = [];
    let heading = '';

    if (state.target.kind === 'node') {
        const { templateId } = state.target;
        const draft = templates[templateId];
        if (!draft) {
            return null;
        }
        heading = getTemplateLabel(draft);
        if (isEditMode && !isLocked(templateId)) {
            items.push({ id: 'add-property', label: 'Add property', icon: faPlus, action: () => addProperty(templateId) });
        }
        items.push({
            id: 'edit',
            label: isEditMode && !isLocked(templateId) ? 'Edit details in the inspector' : 'Show details in the inspector',
            icon: faPen,
            action: () => select({ kind: 'template', id: templateId }),
        });
        if (!editor.ui.expandAll && !editor.ui.expandedIds.includes(templateId)) {
            items.push({
                id: 'expand',
                label: 'Load linked templates',
                icon: faSitemap,
                action: () => dispatch({ type: 'ui/expand', id: templateId }),
            });
        }
        items.push({
            id: 'focus',
            label: 'Zoom to template',
            icon: faMagnifyingGlassMinus,
            action: () => focusTemplate(templateId),
        });
        if (!draft.isNew) {
            items.push({
                id: 'open',
                label: 'Open template page',
                icon: faExternalLinkAlt,
                action: () => window.open(reverse(ROUTES.TEMPLATE, { id: templateId }), '_blank'),
            });
        }
        if (templateId !== rootId && (isEditMode || !draft.isNew)) {
            items.push({
                id: 'remove',
                label: draft.isNew ? 'Discard template' : 'Collapse (hide from the canvas)',
                icon: draft.isNew ? faTrash : faMinus,
                danger: draft.isNew,
                action: () => (draft.isNew ? dispatch({ type: 'template/removeFromCanvas', id: templateId }) : collapse(templateId)),
            });
        }
    } else if (state.target.kind === 'edge') {
        const { templateId, propertyKey } = state.target;
        const property = templates[templateId]?.properties.find((candidate) => candidate.key === propertyKey);
        heading = property?.path?.label ?? 'Wire';
        items.push({
            id: 'select',
            label: 'Edit property in the inspector',
            icon: faPen,
            action: () => select({ kind: 'property', templateId, key: propertyKey }),
        });
        if (isEditMode && !isLocked(templateId)) {
            items.push({
                id: 'relink',
                label: 'Point at another template…',
                icon: faLink,
                action: () => openExistingTemplateDialog({ linkFrom: { templateId, key: propertyKey } }),
            });
            items.push({
                id: 'unlink',
                label: 'Remove the wire (clear the type)',
                icon: faLinkSlash,
                danger: true,
                action: () => dispatch({ type: 'property/unlink', templateId, key: propertyKey }),
            });
        }
    } else {
        heading = 'Canvas';
        if (isEditMode) {
            items.push({
                id: 'new',
                label: 'New template here',
                icon: faShapes,
                action: () => openNewTemplateDialog({ position: state.flowPosition }),
            });
            items.push({
                id: 'existing',
                label: 'Add an existing template here…',
                icon: faLink,
                action: () => openExistingTemplateDialog({ position: state.flowPosition }),
            });
        }
        items.push({ id: 'layout', label: 'Auto-layout', icon: faSitemap, action: runLayout });
        items.push({ id: 'fit', label: 'Fit view', icon: faMagnifyingGlassMinus, action: fitAll });
    }

    return (
        <CanvasMenu x={state.x} y={state.y} heading={heading} onClose={onClose} className="w-[260px]">
            <ListBox
                aria-label="Canvas actions"
                autoFocus
                onAction={(key) => {
                    items.find((item) => item.id === key)?.action();
                    onClose();
                }}
            >
                {items.map((item) => (
                    <ListBox.Item key={item.id} id={item.id} textValue={String(item.label)} className={item.danger ? 'text-danger' : undefined}>
                        <FontAwesomeIcon icon={item.icon} className="mr-2 w-4 text-muted" />
                        {item.label}
                    </ListBox.Item>
                ))}
            </ListBox>
        </CanvasMenu>
    );
};

export default CanvasContextMenu;
