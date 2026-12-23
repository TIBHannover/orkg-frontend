import type { Connection, Edge, Node, Viewport, XYPosition } from '@xyflow/react';

import type { EntityType } from '@/services/backend/types';

/** What a node or an edge stands for: an ORKG entity, or a text the user typed. */
export type DiagramEntity = {
    /** The ORKG id of a linked entity; the label itself for free text. */
    id: string;
    label: string;
    /** Whether `id` is an entity of the ORKG. */
    linked: boolean;
    _class?: EntityType;
    /** Classes of a linked resource: they decide which page the node links to. */
    classes?: string[];
};

export type EntityNodeType = Node<DiagramEntity, 'entity'>;
export type GroupNodeType = Node<{ label: string }, 'group'>;
export type DiagramNode = EntityNodeType | GroupNodeType;
/** An edge without `data` is an unlabeled connection. */
export type DiagramEdge = Edge<DiagramEntity, 'entity'>;

/** A diagram as it is published, exported and parked in the browser. */
export type Diagram = {
    nodes: DiagramNode[];
    edges: DiagramEdge[];
    viewport?: Viewport;
};

/** The dialog the editor shows; `null` when none is open. */
export type DiagramDialog =
    /** `parentId` puts the new node into that group, at a `position` relative to it. */
    | { kind: 'addNode'; position: XYPosition; parentId?: string }
    | { kind: 'editNode'; nodeId: string }
    | { kind: 'addEdge'; connection: Connection }
    | { kind: 'editEdge'; edgeId: string }
    | { kind: 'addGroup'; memberIds: string[] }
    | { kind: 'renameGroup'; groupId: string }
    | { kind: 'save' }
    | { kind: 'export' }
    | { kind: 'help' };
