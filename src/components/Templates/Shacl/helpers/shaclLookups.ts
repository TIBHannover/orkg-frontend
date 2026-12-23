import type { ShaclLookups } from '@/components/Templates/Shacl/helpers/resolveShapes';
import { ENTITIES, PREDICATES } from '@/constants/graphSettings';
import { getClassById, getClasses } from '@/services/backend/classes';
import { getPredicate, getPredicates } from '@/services/backend/predicates';
import { getStatusCode } from '@/services/backend/problemDetails';
import { getResource } from '@/services/backend/resources';
import { getStatements } from '@/services/backend/statements';
import { getTemplates } from '@/services/backend/templates';

/** "There is none" is an answer; any other failure is not, and rejects (see `ShaclLookups`). */
const orNull = async <T>(request: Promise<T>): Promise<T | null> => {
    try {
        return await request;
    } catch (error) {
        if (getStatusCode(error) === 404) {
            return null;
        }
        throw error;
    }
};

/** The questions `resolveShapes` asks, answered by the backend. */
const shaclLookups: ShaclLookups = {
    classById: (id) => orNull(getClassById(id)),
    // the answer is checked against the question: a filter the backend did not apply must not pass for a match
    classByUri: async (uri) => (await getClasses({ uri, size: 1 })).content.find((item) => item.uri === uri) ?? null,
    predicateById: (id) => orNull(getPredicate(id)),
    // a property is tied to an IRI by its own `uri` (how a save creates one) or, as older data does it, by a "same as" statement
    predicateByUri: async (uri) => {
        const withUri = (await getPredicates({ uri, size: 1 })).content.find((item) => item.uri === uri);
        if (withUri) {
            return withUri;
        }
        const [statement] = await getStatements({ objectLabel: uri, predicateId: PREDICATES.SAME_AS, subjectClasses: ['Predicate'], size: 1 });
        return statement?.subject._class === ENTITIES.PREDICATE ? { id: statement.subject.id, label: statement.subject.label } : null;
    },
    predicateByLabel: async (label) => (await getPredicates({ q: label, exact: true, size: 1 })).content[0] ?? null,
    resourceById: (id) => orNull(getResource(id)),
    templateByClass: async (classId) => (await getTemplates({ targetClass: classId, size: 1 })).content[0] ?? null,
};

export default shaclLookups;
