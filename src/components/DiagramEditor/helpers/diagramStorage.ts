import type { Viewport, XYPosition } from '@xyflow/react';

import { getNodeSize, isGroupNode } from '@/components/DiagramEditor/helpers/grouping';
import type { Diagram, DiagramEdge, DiagramEntity, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import { DIAGRAM_LOCAL_STORAGE_KEY } from '@/constants/localStorageKeys';

export const EMPTY_DIAGRAM: Diagram = { nodes: [], edges: [] };

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

const toText = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

const toSize = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined);

const toPosition = (value: unknown): XYPosition | null =>
    isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number' && Number.isFinite(value.x) && Number.isFinite(value.y)
        ? { x: value.x, y: value.y }
        : null;

const toViewport = (value: unknown): Viewport | undefined => {
    const position = toPosition(value);
    return position && isRecord(value) && toSize(value.zoom) ? { ...position, zoom: value.zoom as number } : undefined;
};

/** The entity behind the `data` of a stored node or edge; null when it carries no label. */
const toEntity = (data: unknown): DiagramEntity | null => {
    if (!isRecord(data)) {
        return null;
    }
    const label = toText(data.label) ?? toText(data.value);
    if (!label) {
        return null;
    }
    const id = toText(data.id) ?? label;
    return {
        id,
        label,
        // diagrams saved before the flag existed mark free text by using the label as the id
        linked: typeof data.linked === 'boolean' ? data.linked : id !== label,
        ...(toText(data._class) && { _class: data._class as string }),
        ...(Array.isArray(data.classes) && { classes: data.classes.filter((classId): classId is string => typeof classId === 'string') }),
    };
};

const toNode = (value: unknown): DiagramNode | null => {
    if (!isRecord(value)) {
        return null;
    }
    const id = toText(value.id);
    const position = toPosition(value.position);
    if (!id || !position) {
        return null;
    }
    // React Flow 11 called the property `parentNode`
    const parentId = toText(value.parentId) ?? toText(value.parentNode);
    const data = isRecord(value.data) ? value.data : {};

    if (value.type === 'group') {
        // the size of a group moved from `style` to the node itself with React Flow 12
        const style = isRecord(value.style) ? value.style : {};
        const width = toSize(value.width) ?? toSize(style.width);
        const height = toSize(value.height) ?? toSize(style.height);
        return {
            id,
            type: 'group',
            position,
            data: { label: toText(data.label) ?? '' },
            ...(parentId && { parentId }),
            ...(width && height && { width, height }),
        };
    }
    // the stored size of any other node is what an earlier render measured: applied again it would pin the node to it
    return {
        id,
        type: 'entity',
        position,
        data: toEntity(data) ?? { id, label: '', linked: false },
        ...(parentId && { parentId }),
    };
};

const toEdge = (value: unknown, index: number): DiagramEdge | null => {
    if (!isRecord(value)) {
        return null;
    }
    const source = toText(value.source);
    const target = toText(value.target);
    if (!source || !target) {
        return null;
    }
    // before edges carried `data`, the label was the edge's own
    const entity = toEntity(value.data) ?? toEntity({ label: value.label });
    const sourceHandle = toText(value.sourceHandle);
    const targetHandle = toText(value.targetHandle);
    return {
        id: toText(value.id) ?? `edge-${source}-${target}-${index}`,
        type: 'entity',
        source,
        target,
        ...(sourceHandle && { sourceHandle }),
        ...(targetHandle && { targetHandle }),
        ...(entity && { data: entity }),
    };
};

/**
 * Reads a diagram of any age: one published by an earlier version of this editor (React Flow 11
 * and 12 serialized their runtime state along with the diagram), a JSON export, or a parked
 * draft. Whatever cannot be drawn is dropped: nodes without a position, a `parentId` that names
 * no group, and edges whose ends are gone.
 */
export const normalizeDiagram = (value: unknown): Diagram => {
    if (!isRecord(value)) {
        return EMPTY_DIAGRAM;
    }
    const seen = new Set<string>();
    const candidates = (Array.isArray(value.nodes) ? value.nodes : []).map(toNode).filter((node): node is DiagramNode => {
        if (!node || seen.has(node.id)) {
            return false;
        }
        seen.add(node.id);
        return true;
    });
    const groupIds = new Set(candidates.filter(isGroupNode).map((node) => node.id));
    const nodes = candidates.map((node): DiagramNode => {
        if (!node.parentId || (groupIds.has(node.parentId) && node.parentId !== node.id)) {
            return node;
        }
        return { ...node, parentId: undefined };
    });

    const edges = (Array.isArray(value.edges) ? value.edges : [])
        .map(toEdge)
        .filter((edge): edge is DiagramEdge => !!edge && seen.has(edge.source) && seen.has(edge.target));

    const viewport = toViewport(value.viewport);
    return { nodes, edges, ...(viewport && { viewport }) };
};

/** Every group in front of its nodes: the order all versions of React Flow read, whatever the order on the canvas. */
const sortParentsFirst = (nodes: DiagramNode[]): DiagramNode[] => {
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const visited = new Set<string>();
    const sorted: DiagramNode[] = [];
    const visit = (node: DiagramNode) => {
        if (visited.has(node.id)) {
            return;
        }
        visited.add(node.id);
        const parent = node.parentId ? nodesById.get(node.parentId) : undefined;
        if (parent) {
            visit(parent);
        }
        sorted.push(node);
    };
    nodes.forEach(visit);
    return sorted;
};

/** The diagram without the state React Flow keeps on it while it is on screen (selection, drag, measures). */
export const serializeDiagram = ({ nodes, edges, viewport }: Diagram): Diagram => ({
    nodes: sortParentsFirst(nodes).map((node): DiagramNode => {
        const base = { id: node.id, position: node.position, ...(node.parentId && { parentId: node.parentId }) };
        if (isGroupNode(node)) {
            return { ...base, type: 'group', data: { label: node.data.label }, ...getNodeSize(node) };
        }
        return { ...base, type: 'entity', data: node.data };
    }),
    edges: edges.map(
        (edge): DiagramEdge => ({
            id: edge.id,
            type: 'entity',
            source: edge.source,
            target: edge.target,
            ...(edge.sourceHandle && { sourceHandle: edge.sourceHandle }),
            ...(edge.targetHandle && { targetHandle: edge.targetHandle }),
            ...(edge.data && { data: edge.data }),
        }),
    ),
    ...(viewport && { viewport }),
});

/** The unpublished diagram parked in this browser, or null when there is none. */
export const readDraft = (): Diagram | null => {
    try {
        const raw = window.localStorage.getItem(DIAGRAM_LOCAL_STORAGE_KEY);
        const diagram = raw ? normalizeDiagram(JSON.parse(raw)) : EMPTY_DIAGRAM;
        return diagram.nodes.length > 0 ? diagram : null;
    } catch {
        return null;
    }
};

export const clearDraft = () => {
    try {
        window.localStorage.removeItem(DIAGRAM_LOCAL_STORAGE_KEY);
    } catch {
        /* storage unavailable */
    }
};

/** Parks the diagram in this browser; an empty one clears the slot. */
export const writeDraft = (diagram: Diagram) => {
    if (diagram.nodes.length === 0) {
        clearDraft();
        return;
    }
    try {
        window.localStorage.setItem(DIAGRAM_LOCAL_STORAGE_KEY, JSON.stringify(serializeDiagram(diagram)));
    } catch {
        /* storage unavailable or full: the draft is a convenience */
    }
};
