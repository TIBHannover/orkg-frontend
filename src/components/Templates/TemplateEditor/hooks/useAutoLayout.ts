import dagre from '@dagrejs/dagre';
import { type Edge, type FitViewOptions, type Node, useReactFlow, type XYPosition } from '@xyflow/react';
import { useCallback } from 'react';

import type { RangeEdgeType } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

export const DEFAULT_NODE_WIDTH = 440;
export const DEFAULT_NODE_HEIGHT = 200;
/** Above this many templates the separation stops growing; the wires have enough room by then. */
const MAX_DENSITY = 8;
const NODE_SEP_PER_TEMPLATE = 10;
const RANK_SEP_PER_TEMPLATE = 30;
const BASE_NODE_SEP = 40;

/** Share of the viewport left free on each side by `fitView`; React Flow reads a unitless padding as pixels. */
const FIT_PADDING = '8%';
const FIT_PADDING_LONE_NODE = '13%';
const FIT_PADDING_FOCUSED_NODE = '14%';

/** No fit zooms in further than this: a single node must not be blown up to the flow's maxZoom. */
const FIT_MAX_ZOOM = 1;

/** Fit options shared by every fit of the whole canvas. */
export const fitViewOptionsFor = (nodeCount: number): FitViewOptions => ({
    padding: nodeCount <= 1 ? FIT_PADDING_LONE_NODE : FIT_PADDING,
    maxZoom: FIT_MAX_ZOOM,
});

/**
 * Tells dagre the order the templates of a column should come in: a wire leaves from a specific
 * property row, so the templates a node points at read best stacked in the order of those rows.
 * Expressed as ordering constraints the ordering phase honours, rather than corrected afterwards —
 * dagre keeps owning the coordinates and the gaps it computed.
 */
const orderingConstraints = (edges: Edge[]): { left: string; right: string }[] => {
    const targetsBySource = new Map<string, { target: string; row: number }[]>();
    edges.forEach((edge) => {
        const { data } = edge as RangeEdgeType;
        if (!data || edge.source === edge.target) {
            return;
        }
        const targets = targetsBySource.get(edge.source);
        if (targets) {
            targets.push({ target: edge.target, row: data.row });
        } else {
            targetsBySource.set(edge.source, [{ target: edge.target, row: data.row }]);
        }
    });
    const constraints: { left: string; right: string }[] = [];
    const seen = new Set<string>();
    targetsBySource.forEach((targets) => {
        const ordered = [...targets].sort((a, b) => a.row - b.row).map(({ target }) => target);
        ordered.forEach((left, index) => {
            const right = ordered[index + 1];
            // skip a pair two nodes already constrain the other way round: the constraint graph must stay acyclic
            if (right && left !== right && !seen.has(`${right}>${left}`) && seen.add(`${left}>${right}`)) {
                constraints.push({ left, right });
            }
        });
    });
    return constraints;
};

const sizeOf = (node: Node) => ({ width: node.measured?.width ?? DEFAULT_NODE_WIDTH, height: node.measured?.height ?? DEFAULT_NODE_HEIGHT });

/** Lay the templates out left-to-right with dagre, using the measured node sizes when available. */
export const layoutNodes = (nodes: Node[], edges: Edge[]): Record<string, XYPosition> => {
    const graph = new dagre.graphlib.Graph();
    graph.setDefaultEdgeLabel(() => ({}));
    // the denser the graph, the more room the wires need between the columns
    const density = Math.min(nodes.length, MAX_DENSITY);
    graph.setGraph({
        rankdir: 'LR',
        nodesep: BASE_NODE_SEP + NODE_SEP_PER_TEMPLATE * density,
        edgesep: 24,
        ranksep: 140 + RANK_SEP_PER_TEMPLATE * density,
        marginx: 20,
        marginy: 20,
        // a template that references one of its ancestors must not route its wire back across the nodes
        acyclicer: 'greedy',
    });
    nodes.forEach((node) => graph.setNode(node.id, sizeOf(node)));
    const laidOutEdges = edges.filter((edge) => edge.source !== edge.target && graph.hasNode(edge.source) && graph.hasNode(edge.target));
    laidOutEdges.forEach((edge) => graph.setEdge(edge.source, edge.target));
    dagre.layout(graph, { constraints: orderingConstraints(laidOutEdges) });
    const positions: Record<string, XYPosition> = {};
    nodes.forEach((node) => {
        const placed = graph.node(node.id);
        if (placed) {
            // dagre positions the node center; React Flow positions the top-left corner
            positions[node.id] = { x: placed.x - placed.width / 2, y: placed.y - placed.height / 2 };
        }
    });
    return positions;
};

type Box = XYPosition & { width: number; height: number };

const isTooClose = (a: Box, b: Box) =>
    a.x < b.x + b.width + BASE_NODE_SEP &&
    b.x < a.x + a.width + BASE_NODE_SEP &&
    a.y < b.y + b.height + BASE_NODE_SEP &&
    b.y < a.y + a.height + BASE_NODE_SEP;

/** The free spot closest to the wanted one; the box only moves up or down, so it stays in its column. */
const nearestFreeSpot = (box: Box, occupied: Box[]): XYPosition => {
    const isFree = (y: number) => !occupied.some((other) => isTooClose({ ...box, y }, other));
    const freeSpots = [
        box.y,
        ...occupied.flatMap((other) => [Math.ceil(other.y + other.height + BASE_NODE_SEP), Math.floor(other.y - box.height - BASE_NODE_SEP)]),
    ].filter(isFree);
    const y = freeSpots.reduce((nearest, candidate) => (Math.abs(candidate - box.y) < Math.abs(nearest - box.y) ? candidate : nearest));
    return { x: box.x, y };
};

/** A template that already has its place and is wired to the new one: the template linking to it, else one it links to. */
const anchorOf = (nodeId: string, edges: Edge[], isSettled: (id: string) => boolean): string | undefined =>
    edges.find((edge) => edge.target === nodeId && edge.source !== nodeId && isSettled(edge.source))?.source ??
    edges.find((edge) => edge.source === nodeId && edge.target !== nodeId && isSettled(edge.target))?.target;

/**
 * Positions for the templates that arrived without one on a canvas whose arrangement is not the
 * automatic layout any more (templates were dragged, dropped at a pointer position or restored).
 * The placed ones stay; a new one keeps the offset the layout gives it from the template it is
 * wired to, then takes the nearest free spot.
 */
export const placeNewNodes = (nodes: Node[], edges: Edge[], positions: Record<string, XYPosition>): Record<string, XYPosition> => {
    const laidOut = layoutNodes(nodes, edges);
    const placedNodes = nodes.filter((node) => positions[node.id]);
    const occupied: Box[] = placedNodes.map((node) => ({ ...positions[node.id], ...sizeOf(node) }));
    const settled: Record<string, XYPosition> = Object.fromEntries(placedNodes.map((node) => [node.id, positions[node.id]]));
    const arranged: Record<string, XYPosition> = {};
    const isSettled = (id: string) => id in settled && id in laidOut;
    let waiting = nodes.filter((node) => !positions[node.id] && laidOut[node.id]);
    while (waiting.length > 0) {
        const anchorIds = new Map(waiting.map((node) => [node.id, anchorOf(node.id, edges, isSettled)]));
        const anchored = waiting.filter((node) => anchorIds.get(node.id));
        // nothing left is wired to a settled template: the rest takes the layout's own coordinates
        const batch = anchored.length > 0 ? anchored : waiting;
        batch.forEach((node) => {
            const anchorId = anchorIds.get(node.id);
            const wanted = anchorId
                ? {
                      x: settled[anchorId].x + laidOut[node.id].x - laidOut[anchorId].x,
                      y: settled[anchorId].y + laidOut[node.id].y - laidOut[anchorId].y,
                  }
                : laidOut[node.id];
            const size = sizeOf(node);
            const position = nearestFreeSpot({ ...wanted, ...size }, occupied);
            occupied.push({ ...position, ...size });
            arranged[node.id] = position;
            // the anchors of this round are already chosen: a template is anchored to one placed in an earlier round
            settled[node.id] = position;
        });
        waiting = waiting.filter((node) => !batch.includes(node));
    }
    return arranged;
};

const useAutoLayout = () => {
    const { getNodes, getEdges, fitView } = useReactFlow();
    // the store itself, not a subscription: this hook is called from the toolbar, the context menu and the shortcuts
    const store = useEditorStore();

    const fitAll = useCallback(() => fitView({ ...fitViewOptionsFor(getNodes().length), duration: 300 }), [getNodes, fitView]);

    const focusTemplate = useCallback(
        (id: string) => fitView({ nodes: [{ id }], padding: FIT_PADDING_FOCUSED_NODE, maxZoom: FIT_MAX_ZOOM, duration: 300 }),
        [fitView],
    );

    const runLayout = useCallback(() => {
        store.dispatch({ type: 'ui/setPositions', positions: layoutNodes(getNodes(), getEdges()), isAutoLayout: true });
        window.requestAnimationFrame(() => fitAll());
    }, [getNodes, getEdges, fitAll, store]);

    return { runLayout, fitAll, focusTemplate };
};

export default useAutoLayout;
