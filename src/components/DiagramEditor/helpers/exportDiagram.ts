import { escape } from 'lodash';

import { serializeDiagram } from '@/components/DiagramEditor/helpers/diagramStorage';
import { getAbsolutePosition, getNodeSize } from '@/components/DiagramEditor/helpers/grouping';
import type { Diagram } from '@/components/DiagramEditor/helpers/types';

const GRAPHML_HEADER = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<graphml xmlns:y="http://www.yworks.com/xml/yfiles-common/3.0" xmlns:x="http://www.yworks.com/xml/yfiles-common/markup/3.0" xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://graphml.graphdrawing.org/xmlns http://graphml.graphdrawing.org/xmlns/1.0/graphml.xsd">',
    '<key id="d0" for="node" attr.name="NodeLabels" y:attr.uri="http://www.yworks.com/xml/yfiles-common/2.0/NodeLabels"/>',
    '<key id="d1" for="node" attr.name="NodeGeometry" y:attr.uri="http://www.yworks.com/xml/yfiles-common/2.0/NodeGeometry"/>',
];

/**
 * The diagram as GraphML with the yFiles extensions for labels and geometry
 * (http://graphml.graphdrawing.org/, https://docs.yworks.com/yfiles-html/dguide/graph/index.html#graph).
 * Groups are written as plain nodes and edge labels are left out. Pass the nodes as React Flow
 * holds them: the geometry comes from their measured size.
 */
export const toGraphML = ({ nodes, edges }: Diagram): string => {
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const nodeElements = nodes.map((node) => {
        const { x, y } = getAbsolutePosition(node, nodesById);
        const { width, height } = getNodeSize(node) ?? { width: 0, height: 0 };
        return [
            `<node id="${escape(node.id)}">`,
            `<data key="d0"><x:List><y:Label><y:Label.Text>${escape(node.data.label)}</y:Label.Text></y:Label></x:List></data>`,
            `<data key="d1"><y:RectD X="${x}" Y="${y}" Width="${width}" Height="${height}"/></data>`,
            '</node>',
        ].join('');
    });
    const edgeElements = edges.map(
        (edge) => `<edge id="${escape(edge.id)}" source="${escape(edge.source)}" target="${escape(edge.target)}" directed="true"/>`,
    );
    return [...GRAPHML_HEADER, '<graph id="G" edgedefault="undirected">', ...nodeElements, ...edgeElements, '</graph>', '</graphml>'].join('\n');
};

/** The diagram in the format it is published in; `normalizeDiagram` reads it back. */
export const toJSON = (diagram: Diagram): string => JSON.stringify(serializeDiagram(diagram), null, 2);

/** A file name without the characters file systems reject. */
export const toFileName = (label: string | undefined, extension: string) => {
    const name = (label ?? '')
        .replace(/[\\/:*?"<>|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return `${name || 'Diagram'}.${extension}`;
};
