import type { Node } from '@xyflow/react';
import { describe, expect, it } from 'vitest';

import { type RangeEdgeType } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import { layoutNodes, placeNewNodes } from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';

const node = (id: string, height = 200): Node => ({
    id,
    position: { x: 0, y: 0 },
    data: {},
    measured: { width: 440, height },
});

/** A wire leaving `source` from property row `row`. */
const edge = (id: string, source: string, target: string, row = 0): RangeEdgeType => ({
    id,
    source,
    target,
    type: 'rangeEdge',
    data: { templateId: source, propertyKey: id, classLabel: 'C', row },
});

const topToBottom = (positions: Record<string, { x: number; y: number }>, ids: string[]) => [...ids].sort((a, b) => positions[a].y - positions[b].y);

describe('layoutNodes', () => {
    it('lays a chain out left to right', () => {
        const positions = layoutNodes([node('a'), node('b')], [edge('e', 'a', 'b')]);
        expect(positions.b.x).toBeGreaterThan(positions.a.x);
    });

    it('separates the columns more the denser the graph is', () => {
        const chain = (count: number) => {
            const nodes = Array.from({ length: count }, (_, index) => node(`n${index}`));
            const edges = Array.from({ length: count - 1 }, (_, index) => edge(`e${index}`, `n${index}`, `n${index + 1}`));
            return layoutNodes(nodes, edges);
        };
        const small = chain(2);
        const large = chain(8);
        expect(small.n1.x - small.n0.x).toBeLessThan(large.n1.x - large.n0.x);
    });

    it('stacks a column in the order of the property rows its wires leave from', () => {
        const nodes = [node('root'), node('a'), node('b'), node('c'), node('d')];
        // the wire to `d` leaves the first row, the wire to `a` the last — the reverse of dagre's natural order
        const edges = [edge('e-d', 'root', 'd', 0), edge('e-c', 'root', 'c', 1), edge('e-b', 'root', 'b', 2), edge('e-a', 'root', 'a', 3)];

        const positions = layoutNodes(nodes, edges);

        expect(topToBottom(positions, ['a', 'b', 'c', 'd'])).toEqual(['d', 'c', 'b', 'a']);
        // dagre still owns the coordinates: the column shares one x and the nodes do not overlap
        expect(positions.a.x).toBe(positions.d.x);
        expect(positions.c.y - positions.d.y).toBeGreaterThanOrEqual(200);
    });

    it('keeps the layout when two templates order a shared target differently', () => {
        const nodes = [node('r1'), node('r2'), node('x'), node('y')];
        const edges = [
            edge('e1', 'r1', 'x', 0),
            edge('e2', 'r1', 'y', 1),
            // r2 asks for the opposite order; the constraint graph must stay acyclic
            edge('e3', 'r2', 'y', 0),
            edge('e4', 'r2', 'x', 1),
        ];

        const positions = layoutNodes(nodes, edges);

        expect(Object.keys(positions).sort()).toEqual(['r1', 'r2', 'x', 'y']);
        expect(positions.x.y).not.toBe(positions.y.y);
    });
});

describe('placeNewNodes', () => {
    const overlappingPairs = (nodes: Node[], positions: Record<string, { x: number; y: number }>) => {
        const pairs: string[] = [];
        nodes.forEach((a, index) => {
            nodes.slice(index + 1).forEach((b) => {
                const [pa, pb] = [positions[a.id], positions[b.id]];
                const [ha, hb] = [a.measured?.height ?? 0, b.measured?.height ?? 0];
                if (pa.x < pb.x + 440 && pb.x < pa.x + 440 && pa.y < pb.y + hb && pb.y < pa.y + ha) {
                    pairs.push(`${a.id}-${b.id}`);
                }
            });
        });
        return pairs;
    };

    const root = node('root', 350);
    const nested = [node('a', 150), node('b', 105), node('c', 105), node('d', 105)];
    const wires = nested.map((target, row) => edge(`e-${target.id}`, 'root', target.id, row));

    it('keeps the templates in place once one was moved by hand, and moves the new ones clear of them', () => {
        const all = [root, ...nested];
        const firstWave = [root, nested[1]];
        const stored = { ...layoutNodes(firstWave, [wires[1]]) };
        // dragged right where the layout of the full graph wants to put the others
        stored.b = { x: layoutNodes(all, wires).a.x, y: 0 };

        const arranged = placeNewNodes(all, wires, stored);

        expect(Object.keys(arranged).sort()).toEqual(['a', 'c', 'd']);
        expect(overlappingPairs(all, { ...stored, ...arranged })).toEqual([]);
    });

    it('puts a template loaded again after a collapse back where the layout had it', () => {
        const all = [root, ...nested];
        const { c, ...stored } = layoutNodes(all, wires);

        expect(placeNewNodes(all, wires, stored)).toEqual({ c });
    });

    it('places a new template relative to the template linking to it, wherever that one was moved', () => {
        const all = [root, ...nested];
        const layout = layoutNodes(all, wires);
        const moved = (position: { x: number; y: number }) => ({ x: position.x + 3000, y: position.y - 2000 });
        const stored = { root: moved(layout.root), a: moved(layout.a), b: moved(layout.b), d: moved(layout.d) };

        expect(placeNewNodes(all, wires, stored)).toEqual({ c: moved(layout.c) });
    });

    it('takes the nearest free spot, above or below, when the wanted one is taken', () => {
        const all = [root, ...nested];
        const layout = layoutNodes(all, wires);
        // `d` was dragged onto the lower half of the place the layout keeps for `c`, and `b` out of the column
        const stored = {
            root: layout.root,
            a: layout.a,
            b: { x: layout.b.x + 1000, y: layout.b.y },
            d: { x: layout.c.x, y: layout.c.y + 60 },
        };

        const arranged = placeNewNodes(all, wires, stored);

        expect(arranged.c.x).toBe(layout.c.x);
        expect(arranged.c.y).toBeLessThan(stored.d.y);
        expect(overlappingPairs(all, { ...stored, ...arranged })).toEqual([]);
    });

    it('anchors a template arriving with the one that links to it', () => {
        const leaf = node('leaf', 105);
        const all = [root, ...nested, leaf];
        const allWires = [...wires, edge('e-leaf', 'c', 'leaf')];
        const layout = layoutNodes(all, allWires);
        const moved = (position: { x: number; y: number }) => ({ x: position.x - 800, y: position.y + 640 });
        const stored = { root: moved(layout.root), a: moved(layout.a), b: moved(layout.b), d: moved(layout.d) };

        expect(placeNewNodes(all, allWires, stored)).toEqual({ c: moved(layout.c), leaf: moved(layout.leaf) });
    });
});
