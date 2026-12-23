import { createInitialState } from '@/components/Templates/TemplateEditor/helpers/templateEditorReducer';
import { CLASSES } from '@/constants/graphSettings';
import type { PropertyShape, Template } from '@/services/backend/types';

export const makeProperty = (overrides: Partial<PropertyShape> & { id: string; type: PropertyShape['type'] }): PropertyShape =>
    ({
        label: `Property ${overrides.id}`,
        placeholder: '',
        description: '',
        order: 0,
        minCount: 1,
        maxCount: 1,
        path: { id: `P${overrides.id}`, label: overrides.label ?? `path ${overrides.id}` },
        createdAt: '2024-01-01T00:00:00Z',
        createdBy: 'user',
        ...overrides,
    }) as PropertyShape;

export const makeTemplate = (overrides: Partial<Template> = {}): Template =>
    ({
        _class: 'resource',
        id: 'R1',
        label: 'Template R1',
        description: '',
        extractionMethod: 'UNKNOWN',
        isClosed: false,
        observatories: [],
        organizations: [],
        properties: [],
        relations: { researchFields: [], researchProblems: [] },
        targetClass: { _class: 'class', id: 'C1', label: 'Class C1' },
        visibility: 'DEFAULT',
        createdAt: '2024-01-01T00:00:00Z',
        createdBy: 'user',
        ...overrides,
    }) as Template;

/** Root R1 (class C1) with a string property, a class-ranged property pointing at C2, and a nested template R2 (class C2). */
export const rootTemplate = makeTemplate({
    id: 'R1',
    properties: [
        makeProperty({ id: 'ps1', type: 'string_literal', datatype: { _class: 'class', id: CLASSES.STRING, label: 'String' }, pattern: '^a$' }),
        makeProperty({ id: 'ps2', type: 'resource', _class: { id: 'C2', label: 'Class C2' } }),
    ],
});

export const nestedTemplate = makeTemplate({
    id: 'R2',
    label: 'Template R2',
    targetClass: { _class: 'class', id: 'C2', label: 'Class C2' },
    properties: [
        makeProperty({ id: 'ps3', type: 'number_literal', datatype: { _class: 'class', id: CLASSES.INTEGER, label: 'Integer' }, minInclusive: 0 }),
    ],
});

export const makeState = (templates: Template[] = [rootTemplate, nestedTemplate], rootId = 'R1') => createInitialState({ rootId, templates });

/** A template in the wire shape (snake_case) the backend answers with, e.g. after a save. */
export const savedTemplate = (id: string, label: string, classId: string) => ({
    id,
    label,
    description: '',
    relations: { research_fields: [], research_problems: [] },
    properties: [],
    observatories: [],
    organizations: [],
    visibility: 'DEFAULT',
    target_class: { id: classId, label: `Class ${classId}` },
    is_closed: false,
    created_at: '2024-01-01T00:00:00Z',
    created_by: 'user',
});

/** An empty page of templates in the wire shape: no template describes the class. */
export const emptyPage = { content: [], page: { total_pages: 0, total_elements: 0, size: 1, number: 0 } };
