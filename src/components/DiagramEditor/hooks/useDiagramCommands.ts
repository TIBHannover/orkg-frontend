import { addEdge, type Connection, useReactFlow, type XYPosition } from '@xyflow/react';

import { createGroup, setParents, ungroup } from '@/components/DiagramEditor/helpers/grouping';
import type { DiagramEdge, DiagramEntity, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import { guid } from '@/utils';

/**
 * The changes the menus, toolbars and dialogs make to the diagram. They go through the React Flow
 * instance, so they reach the canvas as node and edge changes like the ones React Flow emits
 * itself. Must be used inside the ReactFlowProvider.
 */
const useDiagramCommands = () => {
    const { addNodes, setNodes, setEdges, updateNodeData, updateEdge, deleteElements } = useReactFlow<DiagramNode, DiagramEdge>();

    return {
        /** `position` is relative to the group when `parentId` is given. */
        addEntityNode: (entity: DiagramEntity, position: XYPosition, parentId?: string) =>
            addNodes({ id: guid(), type: 'entity', position, data: entity, ...(parentId && { parentId }) }),

        updateEntityNode: (nodeId: string, entity: DiagramEntity) => updateNodeData(nodeId, entity, { replace: true }),

        /** `entity` is the label of the edge; `null` connects the two nodes without one. */
        connect: (connection: Connection, entity: DiagramEntity | null) =>
            setEdges((edges) => addEdge<DiagramEdge>({ ...connection, type: 'entity', ...(entity && { data: entity }) } as DiagramEdge, edges)),

        updateEntityEdge: (edgeId: string, entity: DiagramEntity | null) => updateEdge(edgeId, { data: entity ?? undefined }),

        groupNodes: (memberIds: string[], label: string) => setNodes((nodes) => createGroup(nodes, memberIds, { id: guid(), label })),

        renameGroup: (groupId: string, label: string) => updateNodeData(groupId, { label }),

        /** Removes the group and keeps its nodes. */
        ungroup: (groupId: string) => setNodes((nodes) => ungroup(nodes, groupId)),

        removeFromGroup: (nodeId: string) => setNodes((nodes) => setParents(nodes, new Map([[nodeId, null]]))),

        /** Deleting a group deletes its nodes with it; the canvas asks for confirmation first. */
        remove: (elements: { nodeIds?: string[]; edgeIds?: string[] }) =>
            deleteElements({
                nodes: elements.nodeIds?.map((id) => ({ id })),
                edges: elements.edgeIds?.map((id) => ({ id })),
            }),
    };
};

export default useDiagramCommands;
