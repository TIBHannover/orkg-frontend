import { http, HttpResponse } from 'msw';

import { thingsUrl } from '@/services/backend/things';
import db from '@/services/mocks/db';
import { formatMSWStatement } from '@/services/mocks/helpers';

const findResource = (id: string) => db.resources.findFirst((q) => q.where({ id }));

const findClass = (id: string) => db.classes.findFirst((q) => q.where({ id }));

const findPredicate = (id: string) => db.predicates.findFirst((q) => q.where({ id }));

const getDefaultResource = (id: string) => ({
    id,
    label: 'resource label 1',
    created_at: '2020-06-22T10:38:53.178764Z',
    classes: [],
    shared: 0,
    created_by: '00000000-0000-0000-0000-000000000000',
    _class: 'resource',
    observatory_id: '00000000-0000-0000-0000-000000000000',
    extraction_method: 'UNKNOWN',
    organization_id: '00000000-0000-0000-0000-000000000000',
});

const formatResourceResponse = (thing: any) => ({
    ...thing,
    classes: thing.classes.split(',').filter((c: string) => c !== ''),
});

const things = [
    // GET /things/:id/subgraph (the successor of the statements bundle): every statement reachable from the root within max_hops
    http.get(`${thingsUrl}/:id/subgraph`, ({ params, request }) => {
        const { id } = params as { id: string };
        const maxHops = Number(new URL(request.url).searchParams.get('max_hops')) || 10;
        const visited = new Set<string>();
        const queue: { id: string; hop: number }[] = [{ id, hop: 0 }];
        const collected: ReturnType<typeof db.statements.findMany> = [];
        while (queue.length > 0) {
            const { id: current, hop } = queue.shift()!;
            if (visited.has(current) || hop >= maxHops) {
                continue;
            }
            visited.add(current);
            db.statements
                .findMany((q) => q.where({ subject: current }))
                .forEach((statement) => {
                    collected.push(statement);
                    queue.push({ id: statement.object, hop: hop + 1 });
                });
        }
        return HttpResponse.json({
            content: collected.map(formatMSWStatement),
            page: { total_pages: 1, total_elements: collected.length, size: collected.length, number: 0 },
        });
    }),
    http.get(`${thingsUrl}/:id`, ({ params }) => {
        const { id } = params as { id: string };

        const resource = findResource(id);
        if (resource) {
            return HttpResponse.json(formatResourceResponse(resource));
        }

        const classEntity = findClass(id);
        if (classEntity) {
            return HttpResponse.json(classEntity);
        }

        const predicate = findPredicate(id);
        if (predicate) {
            return HttpResponse.json(predicate);
        }

        return HttpResponse.json(getDefaultResource(id));
    }),
];

export default things;
