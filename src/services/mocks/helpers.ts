import { faker } from '@faker-js/faker';
import { SnakeCasedProperties } from 'type-fest';

import { MISC } from '@/constants/graphSettings';
import { Class, Literal, Predicate, Resource, Statement } from '@/services/backend/types';
import db from '@/services/mocks/db';

export type CapturedRequest = { url: URL; method: string; headers: Headers; body?: unknown };

/**
 * Snapshot a request inside a per-test handler override, e.g.:
 *   const captured: CapturedRequest[] = [];
 *   server.use(http.put(url, async ({ request }) => {
 *       captured.push(await recordRequest(request));
 *       return new HttpResponse(null, { status: 204 });
 *   }));
 */
export const recordRequest = async (request: Request): Promise<CapturedRequest> => ({
    url: new URL(request.url),
    method: request.method,
    headers: request.headers,
    body: request.method !== 'GET' && request.method !== 'DELETE' ? await request.clone().json() : undefined,
});

export const findEntityById = (id: string) =>
    db.resources.findFirst((q) => q.where({ id })) ??
    db.literals.findFirst((q) => q.where({ id })) ??
    db.classes.findFirst((q) => q.where({ id })) ??
    db.lists.findFirst((q) => q.where({ id })) ??
    null;

export const createMSWResource = async (data: Partial<SnakeCasedProperties<Resource>>) => {
    const id = `R${faker.number.int()}`;
    const { classes, ...rest } = data;
    return db.resources.create({
        id: data.id ?? `R${faker.number.int()}`,
        label: data.label ?? `resource ${id}`,
        created_at: faker.date.recent().toISOString(),
        classes: classes && classes?.length ? classes.join(',') : '',
        shared: 0,
        created_by: faker.string.uuid(),
        featured: faker.datatype.boolean(),
        unlisted: faker.datatype.boolean(),
        verified: faker.datatype.boolean(),
        extraction_method: 'UNKNOWN',
        organization_id: faker.string.uuid(),
        observatory_id: faker.string.uuid(),
        formatted_label: data.formatted_label ?? '',
        ...rest,
    });
};

export const createMSWPredicate = async (data: Partial<SnakeCasedProperties<Predicate>>) => {
    const id = `R${faker.number.int()}`;
    return db.predicates.create({
        id: data.id ?? `P${faker.number.int()}`,
        label: data.label ?? `predicate ${id}`,
        uri: data.uri ?? null,
        created_at: faker.date.recent().toISOString(),
        created_by: faker.string.uuid(),
        ...data,
    });
};

export const createMSWLiteral = async (data: Partial<SnakeCasedProperties<Literal>>) => {
    const id = `L${faker.number.int()}`;

    return db.literals.create({
        id: data.id ?? `L${faker.number.int()}`,
        label: data.label ?? `literal ${id}`,
        datatype: MISC.DEFAULT_LITERAL_DATATYPE,
        created_at: faker.date.recent().toISOString(),
        created_by: faker.string.uuid(),
        ...data,
    });
};

export const createMSWClass = async (data: Partial<Class>) => {
    const id = `C${faker.number.int()}`;
    return db.classes.create({
        id: data.id ?? `C${faker.number.int()}`,
        label: data.label ?? `class ${id}`,
        uri: data.uri ?? null,
        created_at: faker.date.recent().toISOString(),
        created_by: faker.string.uuid(),
        ...data,
    });
};

export const createMSWStatement = async (
    data: Partial<SnakeCasedProperties<Omit<Statement, 'subject' | 'predicate' | 'object'>>> & { subject: string; predicate: string; object: string },
) => {
    const { subject, predicate, object, ...rest } = data;
    return db.statements.create({
        id: data.id ?? `S${faker.number.int()}`,
        subject: subject ?? faker.string.uuid(),
        predicate: predicate ?? faker.string.uuid(),
        object: object ?? faker.string.uuid(),
        created_at: faker.date.recent().toISOString(),
        created_by: faker.string.uuid(),
        extraction_method: 'UNKNOWN',
        organization_id: faker.string.uuid(),
        observatory_id: faker.string.uuid(),
        ...rest,
    });
};

/** A stored statement in the wire shape the generated client deserialises (entities resolved, classes as an array). */
export const formatMSWStatement = (statement: { subject: string; predicate: string; object: string }) => {
    const subjectRef = findEntityById(statement.subject);
    const predicateRef = db.predicates.findFirst((q) => q.where({ id: statement.predicate }));
    const objectRef = findEntityById(statement.object);
    const withClasses = (entity: ReturnType<typeof findEntityById>) =>
        entity && 'classes' in entity ? { ...entity, classes: entity.classes.split(',').filter((c) => c !== '') } : entity;
    return { ...statement, subject: withClasses(subjectRef), predicate: predicateRef, object: withClasses(objectRef) };
};
