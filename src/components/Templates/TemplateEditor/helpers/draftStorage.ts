import { z } from 'zod';

import type { EditorUiState, EntityRef, PendingEntity, PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { TEMPLATE_EDITOR_DRAFTS_KEY } from '@/constants/localStorageKeys';
import type { ExtractionMethod } from '@/services/backend/types';

/** Bumped whenever the shape below changes in a way an older payload does not survive; a payload written by another version is ignored. */
export const DRAFTS_STORAGE_VERSION = 1;

/**
 * The unsaved editor drafts parked in the browser, so the user can leave the editor and pick the
 * work up later. The undo history is deliberately left out: it is up to `MAX_HISTORY` full copies
 * of every draft, which would blow the storage quota for no real gain.
 */
export type PersistedDrafts = {
    version: number;
    /** The root id the drafts were written with; on `/templates/new` that is a `tmp-` id. */
    rootId: string;
    templates: Record<string, TemplateDraft>;
    /** Last loaded/saved copy per id, so dirtiness and the save review survive the reload too. */
    baselines: Record<string, TemplateDraft>;
    /** `isAutoArranged` is missing in a payload written before it was parked: the positions then count as hand-made. */
    ui: Pick<EditorUiState, 'positions' | 'expandedIds' | 'collapsedClassIds'> & Partial<Pick<EditorUiState, 'isAutoArranged'>>;
};

export const draftStorageKey = (scope: string) => `${TEMPLATE_EDITOR_DRAFTS_KEY}.${scope}`;

/*
 * The shape a parked payload must have. The editor renders whatever it restores, so a payload that
 * only looks right on the outside (an older draft shape, a hand-edited entry) would take the page down
 * on every visit, before Reset can be reached. `satisfies` ties each schema to its draft type: a field
 * added to the type and not here fails the type check (and is the moment to think about the version).
 */
const pendingEntitySchema: z.ZodType<PendingEntity> = z.lazy(() =>
    z.object({
        kind: z.enum(['class', 'predicate']),
        description: z.string().optional(),
        uri: z.string().nullish(),
        // eslint-disable-next-line @typescript-eslint/no-use-before-define -- a pending class may have a pending parent class
        parentClass: entityRefSchema.nullish(),
        ontology: z.string().optional(),
    }),
);

const entityRefSchema = z.object({
    id: z.string(),
    label: z.string(),
    _class: z.string().nullish(),
    uri: z.string().nullish(),
    pending: pendingEntitySchema.optional(),
}) satisfies z.ZodType<EntityRef>;

const propertyShapeDraftSchema = z.object({
    key: z.string(),
    id: z.string().optional(),
    label: z.string().optional(),
    path: entityRefSchema.nullable(),
    placeholder: z.string(),
    description: z.string(),
    minCount: z.number().nullable(),
    maxCount: z.number().nullable(),
    range: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('datatype'), datatype: entityRefSchema }),
        z.object({ kind: z.literal('class'), class: entityRefSchema }),
        z.object({ kind: z.literal('none') }),
    ]),
    pattern: z.string(),
    minInclusive: z.string(),
    maxInclusive: z.string(),
}) satisfies z.ZodType<PropertyShapeDraft>;

const templateDraftSchema = z.object({
    id: z.string(),
    isNew: z.boolean(),
    label: z.string(),
    description: z.string(),
    targetClass: entityRefSchema.nullable(),
    relations: z.object({ researchFields: z.array(entityRefSchema), researchProblems: z.array(entityRefSchema) }),
    isClosed: z.boolean(),
    hasLabelFormat: z.boolean(),
    formattedLabel: z.string(),
    properties: z.array(propertyShapeDraftSchema),
    createdBy: z.string().nullable(),
    createdAt: z.string().nullable(),
    extractionMethod: z.custom<ExtractionMethod>((value) => typeof value === 'string'),
    observatories: z.array(z.string()),
    organizations: z.array(z.string()),
}) satisfies z.ZodType<TemplateDraft>;

const draftsSchema = z.record(z.string(), templateDraftSchema);

const persistedDraftsSchema = z.object({
    version: z.literal(DRAFTS_STORAGE_VERSION),
    rootId: z.string(),
    templates: draftsSchema,
    baselines: draftsSchema.optional(),
    ui: z
        .object({
            positions: z.record(z.string(), z.object({ x: z.number(), y: z.number() })).optional(),
            isAutoArranged: z.boolean().optional(),
            expandedIds: z.array(z.string()).optional(),
            collapsedClassIds: z.array(z.string()).optional(),
        })
        .optional(),
});

/** The parked drafts of a scope, or null when there are none, or the payload is unreadable, of another version or not shaped like drafts. */
export const readDrafts = (scope: string): PersistedDrafts | null => {
    if (typeof window === 'undefined') {
        return null;
    }
    try {
        const raw = window.localStorage.getItem(draftStorageKey(scope));
        if (!raw) {
            return null;
        }
        const parsed = persistedDraftsSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) {
            return null;
        }
        const { rootId, templates, baselines, ui } = parsed.data;
        // a payload without its root draft cannot open an editor
        if (!templates[rootId]) {
            return null;
        }
        return {
            version: DRAFTS_STORAGE_VERSION,
            rootId,
            templates,
            baselines: baselines ?? {},
            ui: {
                positions: ui?.positions ?? {},
                isAutoArranged: ui?.isAutoArranged,
                expandedIds: ui?.expandedIds ?? [],
                collapsedClassIds: ui?.collapsedClassIds ?? [],
            },
        };
    } catch {
        return null;
    }
};

export const clearDrafts = (scope: string) => {
    if (typeof window === 'undefined') {
        return;
    }
    try {
        window.localStorage.removeItem(draftStorageKey(scope));
    } catch {
        /* storage unavailable */
    }
};

/** Writes the drafts of a scope. A full quota drops this scope instead of failing the editor. */
export const writeDrafts = (scope: string, payload: Omit<PersistedDrafts, 'version'>) => {
    if (typeof window === 'undefined') {
        return;
    }
    try {
        window.localStorage.setItem(draftStorageKey(scope), JSON.stringify({ ...payload, version: DRAFTS_STORAGE_VERSION }));
    } catch {
        clearDrafts(scope);
    }
};

/** Drops the parked drafts of every scope (sign-out: the next user must not inherit them). */
export const clearAllDrafts = () => {
    if (typeof window === 'undefined') {
        return;
    }
    try {
        const keys = Object.keys(window.localStorage).filter((key) => key.startsWith(`${TEMPLATE_EDITOR_DRAFTS_KEY}.`));
        keys.forEach((key) => window.localStorage.removeItem(key));
    } catch {
        /* storage unavailable */
    }
};
