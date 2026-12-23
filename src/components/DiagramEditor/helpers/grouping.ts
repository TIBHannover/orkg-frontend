import type { Dimensions, XYPosition } from '@xyflow/react';

import type { DiagramNode, GroupNodeType } from '@/components/DiagramEditor/helpers/types';

/** Space a group keeps around its nodes (flow units). */
export const GROUP_PADDING = 24;
/** Height of the bar that carries the group's label; the nodes of the group start below it. */
export const GROUP_HEADER_HEIGHT = 32;

export const isGroupNode = (node: Pick<DiagramNode, 'type'>): node is GroupNodeType => node.type === 'group';

/** The size a node is drawn with: a fixed one wins over what React Flow measured. Null until it is known. */
export const getNodeSize = (node: DiagramNode): Dimensions | null => {
    const width = node.width ?? node.measured?.width;
    const height = node.height ?? node.measured?.height;
    return width && height ? { width, height } : null;
};

const indexById = (nodes: DiagramNode[]) => new Map(nodes.map((node) => [node.id, node]));

/** The position of a node on the canvas: its own position is relative to its group. */
export const getAbsolutePosition = (node: DiagramNode, nodesById: Map<string, DiagramNode>): XYPosition => {
    let { x, y } = node.position;
    // guards against a parent cycle in a stored diagram
    const visited = new Set([node.id]);
    let parent = node.parentId ? nodesById.get(node.parentId) : undefined;
    while (parent && !visited.has(parent.id)) {
        x += parent.position.x;
        y += parent.position.y;
        visited.add(parent.id);
        parent = parent.parentId ? nodesById.get(parent.parentId) : undefined;
    }
    return { x, y };
};

const groupChildren = (nodes: DiagramNode[]) => {
    const childrenByParent = new Map<string, DiagramNode[]>();
    nodes.forEach((node) => {
        if (!node.parentId) {
            return;
        }
        const children = childrenByParent.get(node.parentId);
        if (children) {
            children.push(node);
        } else {
            childrenByParent.set(node.parentId, [node]);
        }
    });
    return childrenByParent;
};

/** Drops the groups that have no nodes left; a nested group that empties its parent takes it along. */
const removeEmptyGroups = (nodes: DiagramNode[]) => {
    let current = nodes;
    for (;;) {
        const childrenByParent = groupChildren(current);
        const isEmptyGroup = (node: DiagramNode) => isGroupNode(node) && !childrenByParent.has(node.id);
        if (!current.some(isEmptyGroup)) {
            return { nodes: current, childrenByParent };
        }
        current = current.filter((node) => !isEmptyGroup(node));
    }
};

type GroupFit = Dimensions & {
    position: XYPosition;
    /** How far the top-left corner moved: the children move the other way to stay where they are. */
    offset: XYPosition;
};

/**
 * Keeps every group wrapped around its nodes, with `GROUP_PADDING` around them and room for the
 * label bar on top, and removes the groups that have no nodes left. A group is a derived frame:
 * it has no size of its own.
 *
 * A group is left as it is while
 * - one of its nodes is not measured yet (first render), or
 * - one of its nodes is dragged and the others stay: the frame has to stand still for the node to
 *   be dragged out of it. When all its nodes are dragged the group simply follows them.
 *
 * The order of the nodes does not matter. Returns the same array when nothing changes.
 */
export const fitGroups = (inputNodes: DiagramNode[]): DiagramNode[] => {
    const { nodes, childrenByParent } = removeEmptyGroups(inputNodes);

    // `null`: the group was visited and stays as it is
    const fits = new Map<string, GroupFit | null>();

    // resolved children first, so a nested group has its final frame before it counts for its parent
    const resolveFit = (node: DiagramNode): GroupFit | null => {
        const known = fits.get(node.id);
        if (known !== undefined) {
            return known;
        }
        // marked before recursing: a parent cycle ends here
        fits.set(node.id, null);

        const children = childrenByParent.get(node.id);
        if (!children) {
            return null;
        }
        const draggedCount = children.filter((child) => child.dragging).length;
        if (draggedCount > 0 && draggedCount < children.length) {
            return null;
        }

        let x1 = Infinity;
        let y1 = Infinity;
        let x2 = -Infinity;
        let y2 = -Infinity;
        for (const child of children) {
            const childFit = isGroupNode(child) ? resolveFit(child) : null;
            const position = childFit?.position ?? child.position;
            const size = childFit ?? getNodeSize(child);
            if (!size) {
                return null;
            }
            x1 = Math.min(x1, position.x - GROUP_PADDING);
            y1 = Math.min(y1, position.y - GROUP_PADDING - GROUP_HEADER_HEIGHT);
            x2 = Math.max(x2, position.x + size.width + GROUP_PADDING);
            y2 = Math.max(y2, position.y + size.height + GROUP_PADDING);
        }

        // whole units: a frame that is already in place must compare equal, whatever the floating point rest
        const offset = { x: Math.round(x1), y: Math.round(y1) };
        const width = Math.round(x2 - offset.x);
        const height = Math.round(y2 - offset.y);
        if (offset.x === 0 && offset.y === 0 && node.width === width && node.height === height) {
            return null;
        }

        const fit: GroupFit = { width, height, offset, position: { x: node.position.x + offset.x, y: node.position.y + offset.y } };
        fits.set(node.id, fit);
        return fit;
    };

    let hasChanges = nodes !== inputNodes;
    nodes.forEach((node) => {
        if (isGroupNode(node) && resolveFit(node)) {
            hasChanges = true;
        }
    });
    if (!hasChanges) {
        return inputNodes;
    }

    return nodes.map((node): DiagramNode => {
        const fit = fits.get(node.id);
        const parentFit = node.parentId ? fits.get(node.parentId) : null;
        if (!fit && !parentFit) {
            return node;
        }
        const { x, y } = fit?.position ?? node.position;
        return {
            ...node,
            ...(fit && { width: fit.width, height: fit.height }),
            position: { x: x - (parentFit?.offset.x ?? 0), y: y - (parentFit?.offset.y ?? 0) },
        };
    });
};

/**
 * Puts nodes into another group, or onto the canvas (`null`), without moving them on screen.
 * Groups are not moved: a group is never put into another one.
 */
export const setParents = (nodes: DiagramNode[], parents: Map<string, string | null>): DiagramNode[] => {
    const nodesById = indexById(nodes);
    let hasChanges = false;
    const next = nodes.map((node): DiagramNode => {
        const parentId = parents.get(node.id);
        const parent = parentId ? nodesById.get(parentId) : undefined;
        if (parentId === undefined || isGroupNode(node) || (parentId !== null && (!parent || !isGroupNode(parent)))) {
            return node;
        }
        if ((node.parentId ?? null) === parentId) {
            return node;
        }
        hasChanges = true;
        const position = getAbsolutePosition(node, nodesById);
        const origin = parent ? getAbsolutePosition(parent, nodesById) : { x: 0, y: 0 };
        return { ...node, parentId: parent?.id, position: { x: position.x - origin.x, y: position.y - origin.y } };
    });
    return hasChanges ? fitGroups(next) : nodes;
};

/**
 * Wraps the given nodes into a new group on the canvas. Groups cannot be members, and a member
 * that sat in another group leaves it.
 */
export const createGroup = (nodes: DiagramNode[], memberIds: string[], group: { id: string; label: string }): DiagramNode[] => {
    const nodesById = indexById(nodes);
    const positions = new Map(
        nodes.filter((node) => memberIds.includes(node.id) && !isGroupNode(node)).map((node) => [node.id, getAbsolutePosition(node, nodesById)]),
    );
    if (positions.size === 0) {
        return nodes;
    }

    const origin = {
        x: Math.min(...[...positions.values()].map((position) => position.x)) - GROUP_PADDING,
        y: Math.min(...[...positions.values()].map((position) => position.y)) - GROUP_PADDING - GROUP_HEADER_HEIGHT,
    };
    const groupNode: GroupNodeType = { id: group.id, type: 'group', position: origin, data: { label: group.label } };

    const members = nodes.map((node): DiagramNode => {
        const position = positions.get(node.id);
        return position ? { ...node, parentId: group.id, selected: false, position: { x: position.x - origin.x, y: position.y - origin.y } } : node;
    });
    return fitGroups([...members, groupNode]);
};

/** Removes a group and leaves its nodes where they are. */
export const ungroup = (nodes: DiagramNode[], groupId: string): DiagramNode[] => {
    const group = nodes.find((node) => node.id === groupId);
    if (!group || !isGroupNode(group)) {
        return nodes;
    }
    return fitGroups(
        nodes
            .filter((node) => node.id !== groupId)
            .map(
                (node): DiagramNode =>
                    node.parentId === groupId
                        ? {
                              ...node,
                              parentId: group.parentId,
                              position: { x: node.position.x + group.position.x, y: node.position.y + group.position.y },
                          }
                        : node,
            ),
    );
};

/**
 * The group a dragged node belongs to where it is now: the innermost group whose frame contains
 * the centre of the node, `null` for the canvas. Its own group wins as long as the centre is
 * inside it. A group whose nodes are all dragged follows them (see `fitGroups`), so those nodes
 * only leave it for another group.
 */
const findDropGroupId = (node: DiagramNode, nodes: DiagramNode[], nodesById: Map<string, DiagramNode>, draggedIds: Set<string>): string | null => {
    const parentId = node.parentId ?? null;
    if (parentId && draggedIds.has(parentId)) {
        return parentId;
    }
    const position = getAbsolutePosition(node, nodesById);
    const size = getNodeSize(node);
    const centre = { x: position.x + (size?.width ?? 0) / 2, y: position.y + (size?.height ?? 0) / 2 };

    let isInParent = false;
    let otherId: string | null = null;
    let otherArea = Infinity;
    for (const candidate of nodes) {
        const frame = isGroupNode(candidate) && !draggedIds.has(candidate.id) ? getNodeSize(candidate) : null;
        const origin = frame && getAbsolutePosition(candidate, nodesById);
        const contains =
            frame &&
            origin &&
            centre.x >= origin.x &&
            centre.x <= origin.x + frame.width &&
            centre.y >= origin.y &&
            centre.y <= origin.y + frame.height;
        if (contains && candidate.id === parentId) {
            isInParent = true;
        } else if (contains && frame.width * frame.height < otherArea) {
            otherId = candidate.id;
            otherArea = frame.width * frame.height;
        }
    }

    const followsNodes = parentId !== null && nodes.every((sibling) => sibling.parentId !== parentId || draggedIds.has(sibling.id));
    if (followsNodes) {
        return otherId ?? parentId;
    }
    return isInParent ? parentId : otherId;
};

const getDraggedIds = (nodes: DiagramNode[]) => new Set(nodes.filter((node) => node.dragging).map((node) => node.id));

/** The group the node that is being dragged would be in if it were dropped now, to highlight it; `null` without one. */
export const getDropTargetId = (nodes: DiagramNode[]): string | null => {
    const node = nodes.find((candidate) => candidate.dragging && !isGroupNode(candidate));
    return node ? findDropGroupId(node, nodes, indexById(nodes), getDraggedIds(nodes)) : null;
};

/**
 * Puts the nodes a drag has just released into the group they were dropped on, or onto the canvas
 * when they were dropped outside of their group. `previous` are the nodes before the changes that
 * ended the drag, `next` the nodes after them.
 */
export const adoptDroppedNodes = (previous: DiagramNode[], next: DiagramNode[]): DiagramNode[] => {
    const draggedIds = getDraggedIds(previous);
    if (draggedIds.size === 0) {
        return next;
    }
    const nodesById = indexById(next);
    const parents = new Map<string, string | null>();
    next.forEach((node) => {
        if (draggedIds.has(node.id) && !node.dragging && !isGroupNode(node)) {
            parents.set(node.id, findDropGroupId(node, next, nodesById, draggedIds));
        }
    });
    return setParents(next, parents);
};
