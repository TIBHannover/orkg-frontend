import type { ScopedMutator } from 'swr';

import { buildTemplateRequest, buildTemplateUpdateRequest } from '@/components/Templates/TemplateEditor/helpers/buildTemplateRequest';
import {
    collectPendingEntities,
    type EntityIdMap,
    isImportedClass,
    type PendingRef,
} from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { PREDICATES } from '@/constants/graphSettings';
import { createClass, setParentClassByID } from '@/services/backend/classes';
import { importClassByURI } from '@/services/backend/import';
import { createLiteral } from '@/services/backend/literals';
import { createPredicate } from '@/services/backend/predicates';
import { parseProblemDetails, pointerToFieldPath } from '@/services/backend/problemDetails';
import { createLiteralStatement } from '@/services/backend/statements';
import { createTemplate, getTemplate, templatesUrl, updateTemplate } from '@/services/backend/templates';
import type { Template } from '@/services/backend/types';

/**
 * The backend writes of a save, free of the editor: the editor's save (`useSaveTemplates`) and the
 * SHACL import (`importDrafts`) store drafts through the same steps: `createPendingEntities`, then
 * `persistDraft` for every draft without a `pendingEntityProblem`, then `refreshTemplateLists`.
 */

/** `saved` is missing when the template was created but could not be read back. */
export type SaveOutcome = { id: string; saved?: Template };

type EntityFailure = { entity: PendingRef; message: string };

export const getSaveErrorMessage = async (error: unknown): Promise<string> => {
    const problem = await parseProblemDetails(error);
    if (problem) {
        const [firstFieldError] = problem.errors;
        if (firstFieldError) {
            return `${pointerToFieldPath(firstFieldError.pointer)} ${firstFieldError.detail}`;
        }
        return problem.detail ?? problem.title ?? 'Saving failed';
    }
    return error instanceof Error && error.message ? error.message : 'Saving failed';
};

const describeEntity = (entity: PendingRef) => `the ${entity.pending.kind === 'class' ? 'class' : 'property'} "${entity.label}"`;

export const describeEntityFailure = ({ entity, message }: EntityFailure) => `Could not create ${describeEntity(entity)}: ${message}`;

/** The description of a created class or predicate; a failure here never undoes the entity itself. */
const addDescription = async (id: string, description: string | undefined) => {
    if (description?.trim()) {
        await createLiteralStatement(id, PREDICATES.DESCRIPTION, await createLiteral(description.trim()));
    }
};

/** A class picked from an external ontology is imported the way the class pickers import it elsewhere; the import knows a class it already has. */
const createOrImportClass = async (entity: PendingRef): Promise<string> => {
    const { ontology, uri } = entity.pending;
    if (isImportedClass(entity) && ontology && uri) {
        return (await importClassByURI({ ontology: ontology.toLowerCase(), uri })).id;
    }
    return createClass(entity.label, uri || undefined);
};

/**
 * Creates the pending classes and predicates the drafts point at, the way their confirmation
 * dialogs used to: classes first, a parent class before its subclasses (all classes of one round in
 * parallel), then the predicates. An entity whose parent could not be created is not created either.
 * Once the entity itself exists its id is kept even if its description or parent link fails (that
 * is only reported), so a retry never creates it twice.
 */
export const createPendingEntities = async (
    entities: PendingRef[],
): Promise<{ idMap: EntityIdMap; failures: EntityFailure[]; warnings: string[] }> => {
    const idMap: EntityIdMap = {};
    const failures: EntityFailure[] = [];
    const warnings: string[] = [];
    const failedIds = new Set<string>();

    const createOne = async (entity: PendingRef, create: () => Promise<string>, finish: (id: string) => Promise<void>) => {
        let id: string;
        try {
            id = await create();
        } catch (error) {
            failedIds.add(entity.id);
            failures.push({ entity, message: await getSaveErrorMessage(error) });
            return;
        }
        idMap[entity.id] = id;
        try {
            await finish(id);
        } catch (error) {
            console.error(error);
            warnings.push(`${describeEntity(entity)} was created, but not all of its details were stored: ${await getSaveErrorMessage(error)}`);
        }
    };

    let classes = entities.filter((entity) => entity.pending.kind === 'class');
    while (classes.length > 0) {
        const parentId = (entity: PendingRef) => entity.pending.parentClass?.id;
        const blocked = classes.filter((entity) => {
            const parent = parentId(entity);
            return !!parent && failedIds.has(parent);
        });
        blocked.forEach((entity) => {
            failedIds.add(entity.id);
            failures.push({ entity, message: 'its parent class could not be created' });
        });
        const ready = classes.filter((entity) => {
            const parent = parentId(entity);
            return !blocked.includes(entity) && (!parent || !isTemporaryId(parent) || !!idMap[parent]);
        });
        if (ready.length === 0) {
            // parents that are neither created nor pending in these drafts (or a cycle): nothing left can be created
            classes
                .filter((entity) => !blocked.includes(entity))
                .forEach((entity) => {
                    failedIds.add(entity.id);
                    failures.push({ entity, message: 'its parent class is not created yet' });
                });
            break;
        }
        // eslint-disable-next-line no-await-in-loop -- a round waits for the parents of the next one
        await Promise.all(
            ready.map((entity) =>
                createOne(
                    entity,
                    () => createOrImportClass(entity),
                    async (id) => {
                        await addDescription(id, entity.pending.description);
                        const parent = parentId(entity);
                        if (parent) {
                            await setParentClassByID(id, idMap[parent] ?? parent);
                        }
                    },
                ),
            ),
        );
        classes = classes.filter((entity) => !ready.includes(entity) && !blocked.includes(entity));
    }

    await Promise.all(
        entities
            .filter((entity) => entity.pending.kind === 'predicate')
            .map((entity) =>
                createOne(
                    entity,
                    () => createPredicate(entity.label, undefined, entity.pending.uri || undefined),
                    (id) => addDescription(id, entity.pending.description),
                ),
            ),
    );

    return { idMap, failures, warnings };
};

/**
 * Why a draft cannot be stored after `createPendingEntities`, or null when it can: it still points at
 * a class or a property that was not created.
 */
export const pendingEntityProblem = (draft: TemplateDraft, failures: EntityFailure[]): string | null => {
    const missing = collectPendingEntities([draft]);
    if (missing.length === 0) {
        return null;
    }
    const failure = failures.find(({ entity }) => missing.some((ref) => ref.id === entity.id));
    return failure ? describeEntityFailure(failure) : `Could not create ${describeEntity(missing[0])}`;
};

export const persistDraft = async (draft: TemplateDraft): Promise<SaveOutcome> => {
    if (draft.isNew) {
        const newId = await createTemplate(buildTemplateRequest(draft));
        if (!newId) {
            throw new Error('The backend did not return the id of the created template');
        }
        // the template exists from here on: a failed reload must not make the next save create it a second time
        const saved = await getTemplate(newId).catch((error: unknown) => {
            console.error(error);
            return undefined;
        });
        return { id: newId, saved };
    }
    await updateTemplate(draft.id, buildTemplateUpdateRequest(draft));
    return { id: draft.id, saved: await getTemplate(draft.id) };
};

/**
 * Drops the template lookups by class (`useTemplateForClass`, the DataBrowser): nothing revalidates
 * them in this app, so whatever stores a template has to. The explicit undefined also drops the
 * entries of pages that are not open; a bare mutate(filter) only refreshes mounted hooks.
 */
export const refreshTemplateLists = (mutate: ScopedMutator) =>
    mutate((key) => Array.isArray(key) && key[1] === templatesUrl && key[2] === 'getTemplates', undefined, { revalidate: true });
