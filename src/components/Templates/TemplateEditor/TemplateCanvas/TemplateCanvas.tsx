'use client';

import {
    Background,
    BackgroundVariant,
    type Connection,
    Controls,
    type Edge,
    type FinalConnectionState,
    type IsValidConnection,
    MiniMap,
    type Node,
    type NodeMouseHandler,
    type OnEdgesChange,
    Panel,
    ReactFlow,
    useNodesInitialized,
    useNodesState,
    useReactFlow,
    type XYPosition,
} from '@xyflow/react';
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import CanvasContextMenu, { type CanvasContextMenuState } from '@/components/Templates/TemplateEditor/CanvasContextMenu/CanvasContextMenu';
import ConnectEndMenu, { type ConnectEndMenuState } from '@/components/Templates/TemplateEditor/ConnectEndMenu/ConnectEndMenu';
import EmptyCanvasHint from '@/components/Templates/TemplateEditor/EmptyCanvasHint/EmptyCanvasHint';
import isBackgroundClick from '@/components/Templates/TemplateEditor/helpers/canvasClicks';
import {
    propertyKeyFromHandle,
    type RangeEdgeType,
    TARGET_HANDLE_PREFIX,
    type TemplateNodeType,
} from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import { fitViewOptionsFor, layoutNodes, placeNewNodes } from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import RangeEdge from '@/components/Templates/TemplateEditor/RangeEdge/RangeEdge';
import TemplateNode from '@/components/Templates/TemplateEditor/TemplateNode/TemplateNode';

const nodeTypes = { templateNode: TemplateNode };
const edgeTypes = { rangeEdge: RangeEdge };
/** Horizontal distance (flow units) between the templates that wait for the canvas to arrange them. */
const SPAWN_GAP = 420;

const minimapNodeColor = (node: Node) => (node.selected ? 'var(--accent)' : 'var(--color-secondary, #80869b)');

type TemplateCanvasProps = {
    /** The canvas sits inside a scrolling page instead of filling a dedicated one. */
    isEmbedded?: boolean;
};

const TemplateCanvas: FC<TemplateCanvasProps> = ({ isEmbedded = false }) => {
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const store = useEditorStore();
    const { state, dispatch, rootId, templates, selection, select } = useTemplateEditor();
    const { positions, isAutoArranged } = state.ui;
    const { screenToFlowPosition, fitView, getNodes, getEdges } = useReactFlow();
    const nodesInitialized = useNodesInitialized();
    const [nodes, setNodes, onNodesChange] = useNodesState<TemplateNodeType>([]);
    const edges = useEditorSelector(({ derived }) => derived.edges);
    const [connectMenu, setConnectMenu] = useState<ConnectEndMenuState | null>(null);
    const [contextMenu, setContextMenu] = useState<CanvasContextMenuState | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // React Flow owns the node list while dragging; reconcile it with the drafts in the store
    const templateIds = useMemo(() => Object.keys(templates), [templates]);
    const nodeCount = templateIds.length;
    // React Flow tracks `fitViewOptions` by identity and pushes a store update to every subscriber on a new object
    const fitOptions = useMemo(() => fitViewOptionsFor(nodeCount), [nodeCount]);
    useEffect(() => {
        setNodes((previous) => {
            const previousById = new Map(previous.map((node) => [node.id, node]));
            let changed = previous.length !== templateIds.length;
            const next = templateIds.map((id, index) => {
                const existing = previousById.get(id);
                if (existing) {
                    return existing;
                }
                changed = true;
                const spawn: XYPosition = positions[id] ?? {
                    x: (positions[rootId]?.x ?? 0) + SPAWN_GAP * Math.max(index, 1),
                    y: positions[rootId]?.y ?? 0,
                };
                return { id, type: 'templateNode' as const, data: { templateId: id }, position: spawn, deletable: id !== rootId };
            });
            return changed ? next : previous;
        });
    }, [templateIds, positions, rootId, setNodes]);

    // positions decided outside a drag (auto-layout, persisted arrangement) flow back into the nodes
    useEffect(() => {
        setNodes((previous) => {
            let changed = false;
            const next = previous.map((node) => {
                const stored = positions[node.id];
                if (!stored || node.dragging || (stored.x === node.position.x && stored.y === node.position.y)) {
                    return node;
                }
                changed = true;
                return { ...node, position: stored };
            });
            return changed ? next : previous;
        });
    }, [positions, setNodes]);

    // arrangement: once sizes are known, place the nodes that have no stored position (nested templates arrive in waves)
    useEffect(() => {
        if (!nodesInitialized) {
            return;
        }
        // React Flow still holds the node of a template that just left the canvas: it must not be given a position again
        const currentNodes = getNodes().filter((node) => templates[node.id]);
        if (currentNodes.length === 0 || currentNodes.every((node) => positions[node.id])) {
            return;
        }
        // a layout only fits the graph it was computed for: an untouched arrangement is redone as a whole
        const arranged = isAutoArranged ? layoutNodes(currentNodes, getEdges()) : placeNewNodes(currentNodes, getEdges(), positions);
        dispatch({ type: 'ui/setPositions', positions: arranged, isAutoLayout: isAutoArranged });
        window.requestAnimationFrame(() => fitView({ ...fitOptions, duration: 200 }));
    }, [nodesInitialized, positions, isAutoArranged, templates, getNodes, getEdges, dispatch, fitView, fitOptions]);

    // the embedded canvas always shows the whole graph: templates hydrating after the first fit are fitted too
    useEffect(() => {
        if (!isEmbedded || !nodesInitialized) {
            return undefined;
        }
        const frame = window.requestAnimationFrame(() => fitView({ ...fitOptions, duration: 200 }));
        return () => window.cancelAnimationFrame(frame);
    }, [isEmbedded, nodeCount, nodesInitialized, fitView, fitOptions]);

    // …and the graph stays on screen when the container itself changes size
    useEffect(() => {
        if (!isEmbedded) {
            return undefined;
        }
        const element = containerRef.current;
        if (!element || typeof ResizeObserver === 'undefined') {
            return undefined;
        }
        let lastWidth = element.clientWidth;
        const observer = new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect.width ?? element.clientWidth;
            if (Math.abs(width - lastWidth) < 2) {
                return;
            }
            lastWidth = width;
            fitView({ ...fitOptions, duration: 200 });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [isEmbedded, fitView, fitOptions]);

    // mirror the store selection onto the nodes
    useEffect(() => {
        let selectedId: string | null = null;
        if (selection?.kind === 'template') {
            selectedId = selection.id;
        } else if (selection?.kind === 'property') {
            selectedId = selection.templateId;
        }
        setNodes((previous) => {
            let changed = false;
            const next = previous.map((node) => {
                const shouldSelect = node.id === selectedId;
                if (!!node.selected === shouldSelect) {
                    return node;
                }
                changed = true;
                return { ...node, selected: shouldSelect };
            });
            return changed ? next : previous;
        });
    }, [selection, setNodes]);

    const onNodeDragStop = useCallback(
        (_event: unknown, _node: Node, draggedNodes: Node[]) => {
            dispatch({ type: 'ui/setPositions', positions: Object.fromEntries(draggedNodes.map((node) => [node.id, node.position])) });
        },
        [dispatch],
    );

    const onNodeClick: NodeMouseHandler<TemplateNodeType> = useCallback(
        (event, node) => {
            // a click inside a property row already selected that property
            if (!isBackgroundClick(event) || (event.target as HTMLElement).closest('[data-property-row]')) {
                return;
            }
            select({ kind: 'template', id: node.id });
        },
        [select],
    );

    const onPaneClick = useCallback(() => {
        select(null);
        setConnectMenu(null);
        setContextMenu(null);
    }, [select]);

    const openContextMenu = useCallback(
        (event: React.MouseEvent | MouseEvent, target: CanvasContextMenuState['target']) => {
            event.preventDefault();
            const bounds = containerRef.current?.getBoundingClientRect();
            setContextMenu({
                x: event.clientX - (bounds?.left ?? 0),
                y: event.clientY - (bounds?.top ?? 0),
                flowPosition: screenToFlowPosition({ x: event.clientX, y: event.clientY }),
                target,
            });
        },
        [screenToFlowPosition],
    );

    const onEdgesChange: OnEdgesChange<RangeEdgeType> = useCallback(
        (changes) => {
            changes.getByType('select').forEach((change) => {
                if (!change.selected) {
                    return;
                }
                const edge = edges.find((candidate) => candidate.id === change.id);
                if (edge?.data) {
                    select({ kind: 'property', templateId: edge.data.templateId, key: edge.data.propertyKey });
                }
            });
        },
        [edges, select],
    );

    const isValidConnection: IsValidConnection<RangeEdgeType> = useCallback(
        (connection) => {
            // read when a wire is dragged: React Flow is handed a new validator only when the store itself changes
            const { state: current, derived } = store.getSnapshot();
            return (
                !!propertyKeyFromHandle(connection.sourceHandle) &&
                !!connection.targetHandle?.startsWith(TARGET_HANDLE_PREFIX) &&
                !!current.templates[connection.target]?.targetClass &&
                // the wire changes the source property's type: not on a locked (system) template
                !derived.lockedIds.includes(connection.source)
            );
        },
        [store],
    );

    const onConnect = useCallback(
        (connection: Connection) => {
            const key = propertyKeyFromHandle(connection.sourceHandle);
            if (key) {
                dispatch({ type: 'property/linkToTemplate', templateId: connection.source, key, targetTemplateId: connection.target });
            }
        },
        [dispatch],
    );

    const onReconnect = useCallback((_oldEdge: Edge, connection: Connection) => onConnect(connection), [onConnect]);

    const onConnectEnd = useCallback(
        (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
            if (connectionState.isValid || connectionState.fromHandle?.type !== 'source' || !connectionState.fromNode) {
                return;
            }
            const key = propertyKeyFromHandle(connectionState.fromHandle.id);
            if (!key) {
                return;
            }
            const { clientX, clientY } = 'changedTouches' in event ? event.changedTouches[0] : event;
            const bounds = containerRef.current?.getBoundingClientRect();
            setConnectMenu({
                templateId: connectionState.fromNode.id,
                propertyKey: key,
                x: clientX - (bounds?.left ?? 0),
                y: clientY - (bounds?.top ?? 0),
                flowPosition: screenToFlowPosition({ x: clientX, y: clientY }),
            });
        },
        [screenToFlowPosition],
    );

    const rootDraft = templates[rootId];
    const showEmptyHint = !!rootDraft && rootDraft.properties.length === 0 && isEditMode;

    return (
        <div ref={containerRef} className="relative h-full w-full">
            <ReactFlow<TemplateNodeType, RangeEdgeType>
                proOptions={{ hideAttribution: true }}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onNodeDragStop={onNodeDragStop}
                onNodeClick={onNodeClick}
                onPaneClick={onPaneClick}
                // the embedded canvas is a viewer: no context menu, the browser's own serves the rest
                onPaneContextMenu={isEmbedded ? undefined : (event: React.MouseEvent | MouseEvent) => openContextMenu(event, { kind: 'pane' })}
                onNodeContextMenu={
                    isEmbedded
                        ? undefined
                        : (event: React.MouseEvent | MouseEvent, node: TemplateNodeType) =>
                              openContextMenu(event, { kind: 'node', templateId: node.id })
                }
                onEdgeContextMenu={
                    isEmbedded
                        ? undefined
                        : (event: React.MouseEvent | MouseEvent, edge: RangeEdgeType) =>
                              edge.data &&
                              openContextMenu(event, { kind: 'edge', templateId: edge.data.templateId, propertyKey: edge.data.propertyKey })
                }
                onConnect={onConnect}
                onConnectEnd={onConnectEnd}
                onReconnect={onReconnect}
                isValidConnection={isValidConnection}
                // the embedded canvas only views: nothing is dragged onto it and it cannot be edited in place
                nodesDraggable={!isEmbedded}
                nodesConnectable={isEditMode}
                edgesReconnectable={isEditMode}
                elementsSelectable
                // wires stay under the templates they cross, also while one of their ends is selected
                elevateEdgesOnSelect={false}
                // no delete key: a property, a wire or a template is removed through the row, the context menu or the inspector
                deleteKeyCode={null}
                // hand-moved nodes always align to a 16px grid: the arrangement is a local convenience, not part of the template
                snapToGrid
                snapGrid={[16, 16]}
                zoomOnDoubleClick={false}
                // embedded in a page, the wheel scrolls the page; Ctrl/⌘ + wheel and pinch still zoom
                zoomOnScroll={!isEmbedded}
                preventScrolling={!isEmbedded}
                minZoom={0.2}
                maxZoom={2}
                fitView
                fitViewOptions={fitOptions}
            >
                <Controls showInteractive={false} position="bottom-left" fitViewOptions={fitOptions} />
                {/* a lone template is its own overview: the minimap would only cover the canvas */}
                {nodeCount > 1 && <MiniMap nodeColor={minimapNodeColor} pannable zoomable position="bottom-right" className="!bg-surface" />}
                <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
                {showEmptyHint && (
                    <Panel position="top-center">
                        <EmptyCanvasHint />
                    </Panel>
                )}
            </ReactFlow>
            {connectMenu && <ConnectEndMenu state={connectMenu} onClose={() => setConnectMenu(null)} />}
            {contextMenu && <CanvasContextMenu state={contextMenu} onClose={() => setContextMenu(null)} />}
        </div>
    );
};

export default TemplateCanvas;
