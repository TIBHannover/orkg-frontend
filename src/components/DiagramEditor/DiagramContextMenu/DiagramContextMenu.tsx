import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faArrowRightFromBracket,
    faMagnifyingGlassMinus,
    faObjectGroup,
    faObjectUngroup,
    faPen,
    faPlus,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ListBox } from '@heroui/react';
import { useReactFlow, type XYPosition } from '@xyflow/react';
import { FC } from 'react';

import FIT_VIEW_OPTIONS from '@/components/DiagramEditor/helpers/fitView';
import type { DiagramEdge, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import useDiagramCommands from '@/components/DiagramEditor/hooks/useDiagramCommands';
import useDiagramEditor from '@/components/DiagramEditor/hooks/useDiagramEditor';
import CanvasMenu from '@/components/Templates/TemplateEditor/CanvasMenu/CanvasMenu';

export type DiagramContextMenuState = {
    /** Where the menu opens: px inside the canvas container. */
    x: number;
    y: number;
    /** The same point in flow coordinates: a node added from the menu is placed there. */
    flowPosition: XYPosition;
    target:
        | { kind: 'pane' }
        | { kind: 'node'; nodeId: string }
        | { kind: 'group'; groupId: string }
        | { kind: 'edge'; edgeId: string }
        /** Several selected nodes; groups are not part of it. */
        | { kind: 'selection'; nodeIds: string[] };
};

type DiagramContextMenuProps = {
    state: DiagramContextMenuState;
    onClose: () => void;
};

type Item = { id: string; label: string; icon: IconDefinition; isDanger?: boolean; action: () => void };

/** The right-click menu of the canvas, a node, a group, an edge or a selection of nodes. */
const DiagramContextMenu: FC<DiagramContextMenuProps> = ({ state, onClose }) => {
    const { openDialog } = useDiagramEditor();
    const { ungroup, removeFromGroup, remove } = useDiagramCommands();
    const { getNode, getInternalNode, getEdge, fitView } = useReactFlow<DiagramNode, DiagramEdge>();
    const { target, flowPosition } = state;

    let heading = 'Canvas';
    const items: Item[] = [];

    if (target.kind === 'node') {
        const node = getNode(target.nodeId);
        if (!node) {
            return null;
        }
        heading = node.data.label || 'Node';
        items.push({ id: 'edit', label: 'Edit node', icon: faPen, action: () => openDialog({ kind: 'editNode', nodeId: node.id }) });
        if (node.parentId) {
            items.push({ id: 'detach', label: 'Remove from group', icon: faArrowRightFromBracket, action: () => removeFromGroup(node.id) });
        }
        items.push({ id: 'delete', label: 'Delete node', icon: faTrash, isDanger: true, action: () => remove({ nodeIds: [node.id] }) });
    } else if (target.kind === 'group') {
        const group = getInternalNode(target.groupId);
        if (!group) {
            return null;
        }
        heading = group.data.label || 'Group';
        const origin = group.internals.positionAbsolute;
        items.push(
            {
                id: 'add',
                label: 'Add node here',
                icon: faPlus,
                action: () =>
                    openDialog({
                        kind: 'addNode',
                        parentId: group.id,
                        position: { x: flowPosition.x - origin.x, y: flowPosition.y - origin.y },
                    }),
            },
            { id: 'rename', label: 'Rename group', icon: faPen, action: () => openDialog({ kind: 'renameGroup', groupId: group.id }) },
            { id: 'ungroup', label: 'Ungroup (keep the nodes)', icon: faObjectUngroup, action: () => ungroup(group.id) },
            {
                id: 'delete',
                label: 'Delete group and its nodes',
                icon: faTrash,
                isDanger: true,
                action: () => remove({ nodeIds: [group.id] }),
            },
        );
    } else if (target.kind === 'edge') {
        const edge = getEdge(target.edgeId);
        if (!edge) {
            return null;
        }
        heading = edge.data?.label || 'Edge';
        items.push(
            { id: 'edit', label: 'Edit edge', icon: faPen, action: () => openDialog({ kind: 'editEdge', edgeId: edge.id }) },
            { id: 'delete', label: 'Delete edge', icon: faTrash, isDanger: true, action: () => remove({ edgeIds: [edge.id] }) },
        );
    } else if (target.kind === 'selection') {
        const { nodeIds } = target;
        heading = `${nodeIds.length} nodes`;
        items.push(
            { id: 'group', label: 'Group selected nodes', icon: faObjectGroup, action: () => openDialog({ kind: 'addGroup', memberIds: nodeIds }) },
            { id: 'delete', label: 'Delete selected nodes', icon: faTrash, isDanger: true, action: () => remove({ nodeIds }) },
        );
    } else {
        items.push(
            { id: 'add', label: 'Add node here', icon: faPlus, action: () => openDialog({ kind: 'addNode', position: flowPosition }) },
            { id: 'fit', label: 'Fit view', icon: faMagnifyingGlassMinus, action: () => fitView({ ...FIT_VIEW_OPTIONS, duration: 200 }) },
        );
    }

    return (
        <CanvasMenu x={state.x} y={state.y} heading={heading} onClose={onClose} className="w-[240px]">
            <ListBox
                aria-label="Diagram actions"
                autoFocus
                onAction={(key) => {
                    items.find((item) => item.id === key)?.action();
                    onClose();
                }}
            >
                {items.map((item) => (
                    <ListBox.Item key={item.id} id={item.id} textValue={item.label} className={item.isDanger ? 'text-danger' : undefined}>
                        <FontAwesomeIcon icon={item.icon} className="mr-2 w-4 text-muted" />
                        {item.label}
                    </ListBox.Item>
                ))}
            </ListBox>
        </CanvasMenu>
    );
};

export default DiagramContextMenu;
