import type { Edge, Node } from '@xyflow/react';
import { isEqual } from 'lodash';

import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';

export type TemplateNodeData = { templateId: string };
export type TemplateNodeType = Node<TemplateNodeData, 'templateNode'>;

export type RangeEdgeData = {
    templateId: string;
    propertyKey: string;
    classLabel: string;
    /** Index of the property row the wire leaves from; the auto-layout orders a column by it. */
    row: number;
};
export type RangeEdgeType = Edge<RangeEdgeData, 'rangeEdge'>;

export const SOURCE_HANDLE_PREFIX = 'src:';
export const TARGET_HANDLE_PREFIX = 'tgt:';

export const sourceHandleId = (propertyKey: string) => `${SOURCE_HANDLE_PREFIX}${propertyKey}`;
export const targetHandleId = (templateId: string) => `${TARGET_HANDLE_PREFIX}${templateId}`;
export const edgeId = (templateId: string, propertyKey: string) => `edge:${templateId}:${propertyKey}`;

export const propertyKeyFromHandle = (handleId: string | null | undefined): string | null =>
    handleId?.startsWith(SOURCE_HANDLE_PREFIX) ? handleId.slice(SOURCE_HANDLE_PREFIX.length) : null;

/**
 * One edge per class-ranged property whose class is the target class of a template on the canvas.
 * An edge that did not change keeps its `previous` object (and the list its identity when none did):
 * React Flow re-renders every edge whose object is new.
 */
export const deriveEdges = (
    templates: Record<string, TemplateDraft>,
    templateByClass: ReadonlyMap<string, string>,
    previous: RangeEdgeType[] = [],
): RangeEdgeType[] => {
    const previousById = new Map(previous.map((edge) => [edge.id, edge]));
    const edges: RangeEdgeType[] = [];
    Object.values(templates).forEach((draft) => {
        draft.properties.forEach((property, row) => {
            if (property.range.kind !== 'class') {
                return;
            }
            const target = templateByClass.get(property.range.class.id);
            if (!target) {
                return;
            }
            const edge: RangeEdgeType = {
                id: edgeId(draft.id, property.key),
                type: 'rangeEdge',
                source: draft.id,
                sourceHandle: sourceHandleId(property.key),
                target,
                targetHandle: targetHandleId(target),
                data: { templateId: draft.id, propertyKey: property.key, classLabel: property.range.class.label, row },
            };
            const existing = previousById.get(edge.id);
            edges.push(existing && isEqual(existing, edge) ? existing : edge);
        });
    });
    return edges.length === previous.length && edges.every((edge, index) => edge === previous[index]) ? previous : edges;
};
