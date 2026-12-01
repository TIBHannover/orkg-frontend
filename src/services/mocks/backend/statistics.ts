import { http, HttpResponse } from 'msw';

import { statisticsUrl } from '@/services/backend/statistics';
import db from '@/services/mocks/db';

/**
 * Mocks `GET /statistics/:group/:name`. Only `statement-count` is counted from `db.statements`;
 * `shared` is the fallback when a fixture sets it without matching rows. Every other metric is 0.
 */
const statistics = [
    http.get(`${statisticsUrl}/:group/:name`, ({ request, params }) => {
        const { name } = params as { group: string; name: string };
        const url = new URL(request.url);

        let value = 0;
        if (name === 'statement-count') {
            const predicateId = url.searchParams.get('predicate_id');
            const subjectId = url.searchParams.get('subject_id');
            const objectId = url.searchParams.get('object_id');

            if (predicateId) {
                value = db.statements.findMany((q) => q.where({ predicate: predicateId })).length;
            } else if (subjectId) {
                value = db.statements.findMany((q) => q.where({ subject: subjectId })).length;
            } else if (objectId) {
                const fromStatements = db.statements.findMany((q) => q.where({ object: objectId })).length;
                value = fromStatements || (db.resources.findFirst((q) => q.where({ id: objectId }))?.shared ?? 0);
            }
        }

        return HttpResponse.json({ value });
    }),
];

export default statistics;
