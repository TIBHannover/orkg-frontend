import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button } from '@heroui/react';
import {
    Background,
    BackgroundVariant,
    type Connection,
    Controls,
    type DefaultEdgeOptions,
    type EdgeMouseHandler,
    MarkerType,
    MiniMap,
    type NodeMouseHandler,
    type OnBeforeDelete,
    type OnEdgesChange,
    type OnNodesChange,
    Panel,
    ReactFlow,
    useEdgesState,
    useNodesState,
    useReactFlow,
} from '@xyflow/react';
import pluralize from 'pluralize';
import { type CSSProperties, FC, type MouseEvent as ReactMouseEvent, useCallback, useMemo, useRef, useState } from 'react';
import { useDebounce } from 'react-use';

import Confirm from '@/components/Confirmation/Confirmation';
import { DropTargetContext } from '@/components/DiagramEditor/context/DiagramEditorContext';
import DiagramContextMenu, { type DiagramContextMenuState } from '@/components/DiagramEditor/DiagramContextMenu/DiagramContextMenu';
import EntityEdge from '@/components/DiagramEditor/EntityEdge/EntityEdge';
import EntityNode from '@/components/DiagramEditor/EntityNode/EntityNode';
import GroupNode from '@/components/DiagramEditor/GroupNode/GroupNode';
import { writeDraft } from '@/components/DiagramEditor/helpers/diagramStorage';
import FIT_VIEW_OPTIONS from '@/components/DiagramEditor/helpers/fitView';
import { adoptDroppedNodes, fitGroups, getDropTargetId, isGroupNode } from '@/components/DiagramEditor/helpers/grouping';
import type { Diagram, DiagramEdge, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import useDiagramEditor from '@/components/DiagramEditor/hooks/useDiagramEditor';
import SelectionToolbar from '@/components/DiagramEditor/SelectionToolbar/SelectionToolbar';

const nodeTypes = { entity: EntityNode, group: GroupNode };
const edgeTypes = { entity: EntityEdge };

// hoisted: React Flow tracks these props by identity
const defaultEdgeOptions: DefaultEdgeOptions = { type: 'entity', markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 } };
const deleteKeyCode = ['Backspace', 'Delete'];
const proOptions = { hideAttribution: true };
// the group node draws its own frame: the one React Flow gives its built-in `group` type is switched off
const canvasStyle = {
    '--xy-node-border': 'none',
    '--xy-node-group-background-color': 'transparent',
    '--xy-node-boxshadow-hover': 'none',
} as CSSProperties;

/** A drag changes the nodes on every frame: the draft is written once they have been still for this long (ms). */
const AUTOSAVE_DELAY = 400;

/** Changes React Flow reports that the user did not make to the diagram itself. */
const PASSIVE_CHANGES = ['dimensions', 'select'];
const hasUserChange = (changes: { toArray: () => { type: string }[] }) => changes.toArray().some((change) => !PASSIVE_CHANGES.includes(change.type));

const minimapNodeColor = (node: DiagramNode) => {
    if (isGroupNode(node)) {
        return 'color-mix(in oklch, var(--color-secondary) 25%, transparent)';
    }
    return node.selected ? 'var(--accent)' : 'var(--color-secondary)';
};

type DiagramCanvasProps = {
    /** The diagram the canvas starts with; mount the canvas again (a new `key`) to replace it. */
    initialDiagram: Diagram;
    /** Park every change in the browser: the unpublished diagram of the create page. */
    persistDraft: boolean;
    /** A dialog is on screen: the keyboard shortcuts of the canvas must not act on the diagram behind it. */
    isDialogOpen: boolean;
    /** The user changed the diagram. */
    onChange: () => void;
};

/**
 * The diagram itself. It owns the nodes and edges; everything around it (menus, toolbars, dialogs,
 * the title bar) reads and changes them through the React Flow instance. Every change of the
 * nodes passes one reducer, which puts dropped nodes into the group they were dropped on
 * (`adoptDroppedNodes`) and keeps the groups wrapped around their nodes (`fitGroups`).
 */
const DiagramCanvas: FC<DiagramCanvasProps> = ({ initialDiagram, persistDraft, isDialogOpen, onChange }) => {
    const { isEditing, openDialog } = useDiagramEditor();
    const { screenToFlowPosition, getNodes } = useReactFlow<DiagramNode, DiagramEdge>();
    const [nodes, setNodes] = useNodesState<DiagramNode>(initialDiagram.nodes);
    const [storedEdges, , applyEdgesChange] = useEdgesState<DiagramEdge>(initialDiagram.edges);
    const [contextMenu, setContextMenu] = useState<DiagramContextMenuState | null>(null);
    const isConfirmingDelete = useRef(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // an edge goes with its ends: one that pointed at a group disappears when the group is dissolved
    const edges = useMemo(() => {
        const nodeIds = new Set(nodes.map((node) => node.id));
        const connected = storedEdges.filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target));
        // the same array while nothing is cut off: React Flow rebuilds its edge lookup for a new one
        return connected.length === storedEdges.length ? storedEdges : connected;
    }, [nodes, storedEdges]);

    const dropTargetId = useMemo(() => getDropTargetId(nodes), [nodes]);

    // the unpublished diagram survives leaving the page
    useDebounce(
        () => {
            if (persistDraft) {
                writeDraft({ nodes, edges });
            }
        },
        AUTOSAVE_DELAY,
        [persistDraft, nodes, edges],
    );

    const onNodesChange: OnNodesChange<DiagramNode> = useCallback(
        (changes) => {
            setNodes((current) => fitGroups(adoptDroppedNodes(current, changes.applyTo(current))));
            if (hasUserChange(changes)) {
                onChange();
            }
        },
        [setNodes, onChange],
    );

    const onEdgesChange: OnEdgesChange<DiagramEdge> = useCallback(
        (changes) => {
            applyEdgesChange(changes);
            if (hasUserChange(changes)) {
                onChange();
            }
        },
        [applyEdgesChange, onChange],
    );

    // a new connection becomes an edge once the dialog has asked for its label
    const onConnect = useCallback((connection: Connection) => openDialog({ kind: 'addEdge', connection }), [openDialog]);

    const onBeforeDelete: OnBeforeDelete<DiagramNode, DiagramEdge> = useCallback(async ({ nodes: deletedNodes, edges: deletedEdges }) => {
        const parts = [
            deletedNodes.length > 0 && pluralize('node', deletedNodes.length, true),
            deletedEdges.length > 0 && pluralize('edge', deletedEdges.length, true),
        ].filter(Boolean);
        // the delete key still reaches React Flow while the confirmation is open: it must not ask twice
        if (parts.length === 0 || isConfirmingDelete.current) {
            return false;
        }
        isConfirmingDelete.current = true;
        return Confirm({
            title: 'Are you sure?',
            message: `Do you want to delete ${parts.join(' and ')} from the diagram?`,
            proceedLabel: 'Delete',
        }).finally(() => {
            isConfirmingDelete.current = false;
        });
    }, []);

    const openContextMenu = (event: ReactMouseEvent | MouseEvent, target: DiagramContextMenuState['target']) => {
        event.preventDefault();
        const bounds = containerRef.current?.getBoundingClientRect();
        setContextMenu({
            x: event.clientX - (bounds?.left ?? 0),
            y: event.clientY - (bounds?.top ?? 0),
            flowPosition: screenToFlowPosition({ x: event.clientX, y: event.clientY }),
            target,
        });
    };

    const onNodeContextMenu: NodeMouseHandler<DiagramNode> = (event, node) => {
        // read on demand: a handler that closed over `nodes` would be a new one on every frame of a drag
        const selectedIds = node.selected
            ? getNodes()
                  .filter((candidate) => candidate.selected && !isGroupNode(candidate))
                  .map((candidate) => candidate.id)
            : [];
        if (isGroupNode(node)) {
            openContextMenu(event, { kind: 'group', groupId: node.id });
        } else if (selectedIds.length > 1) {
            // one of several selected nodes stands for the selection
            openContextMenu(event, { kind: 'selection', nodeIds: selectedIds });
        } else {
            openContextMenu(event, { kind: 'node', nodeId: node.id });
        }
    };

    const onSelectionContextMenu = (event: ReactMouseEvent, selectedNodes: DiagramNode[]) => {
        const nodeIds = selectedNodes.filter((node) => !isGroupNode(node)).map((node) => node.id);
        if (nodeIds.length > 0) {
            openContextMenu(event, { kind: 'selection', nodeIds });
        }
    };

    const onNodeDoubleClick: NodeMouseHandler<DiagramNode> = (_event, node) =>
        openDialog(isGroupNode(node) ? { kind: 'renameGroup', groupId: node.id } : { kind: 'editNode', nodeId: node.id });

    const onEdgeDoubleClick: EdgeMouseHandler<DiagramEdge> = (_event, edge) => openDialog({ kind: 'editEdge', edgeId: edge.id });

    const addNodeAtCentre = () => {
        const bounds = containerRef.current?.getBoundingClientRect();
        if (bounds) {
            openDialog({ kind: 'addNode', position: screenToFlowPosition({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }) });
        }
    };

    return (
        <div ref={containerRef} className="relative h-full w-full" data-testid="diagram-canvas">
            <DropTargetContext.Provider value={dropTargetId}>
                <ReactFlow<DiagramNode, DiagramEdge>
                    proOptions={proOptions}
                    style={canvasStyle}
                    nodeTypes={nodeTypes}
                    edgeTypes={edgeTypes}
                    nodes={nodes}
                    edges={edges}
                    defaultEdgeOptions={defaultEdgeOptions}
                    // the arrow heads take the colour of their edge
                    defaultMarkerColor={null}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onBeforeDelete={onBeforeDelete}
                    onPaneClick={() => setContextMenu(null)}
                    // a published diagram that is only viewed keeps the browser's own context menu
                    onPaneContextMenu={isEditing ? (event) => openContextMenu(event, { kind: 'pane' }) : undefined}
                    onNodeContextMenu={isEditing ? onNodeContextMenu : undefined}
                    onEdgeContextMenu={isEditing ? (event, edge) => openContextMenu(event, { kind: 'edge', edgeId: edge.id }) : undefined}
                    onSelectionContextMenu={isEditing ? onSelectionContextMenu : undefined}
                    onNodeDoubleClick={isEditing ? onNodeDoubleClick : undefined}
                    onEdgeDoubleClick={isEditing ? onEdgeDoubleClick : undefined}
                    nodesDraggable={isEditing}
                    nodesConnectable={isEditing}
                    // nodes stay selectable when viewing: React Flow lets clicks through to a node (its link, its tooltip) only then
                    elementsSelectable
                    // not behind a dialog or a menu
                    deleteKeyCode={isEditing && !isDialogOpen && !contextMenu ? deleteKeyCode : null}
                    selectionKeyCode={isEditing ? 'Shift' : null}
                    // a double click edits the node or edge under it
                    zoomOnDoubleClick={false}
                    minZoom={0.2}
                    maxZoom={2}
                    fitView
                    fitViewOptions={FIT_VIEW_OPTIONS}
                >
                    <Controls showInteractive={false} position="bottom-left" fitViewOptions={FIT_VIEW_OPTIONS} />
                    <MiniMap nodeColor={minimapNodeColor} pannable zoomable position="bottom-right" className="!bg-surface" />
                    <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
                    {isEditing && <SelectionToolbar />}
                    {isEditing && (
                        <Panel position="top-left">
                            <Button size="sm" variant="secondary" onPress={addNodeAtCentre}>
                                <FontAwesomeIcon icon={faPlus} /> Add node
                            </Button>
                        </Panel>
                    )}
                    {isEditing && nodes.length === 0 && (
                        <Panel position="top-center" className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted shadow-sm">
                            Right-click the canvas to add the first node.
                        </Panel>
                    )}
                </ReactFlow>
            </DropTargetContext.Provider>
            {contextMenu && <DiagramContextMenu state={contextMenu} onClose={() => setContextMenu(null)} />}
        </div>
    );
};

export default DiagramCanvas;
