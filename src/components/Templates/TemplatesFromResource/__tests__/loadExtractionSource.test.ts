import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadClassContext, loadExtractionSource } from '@/components/Templates/TemplatesFromResource/hooks/useTemplateProposals';
import { CLASSES } from '@/constants/graphSettings';
import { getClassById } from '@/services/backend/classes';
import { getComparison } from '@/services/backend/comparisons';
import { getResource } from '@/services/backend/resources';
import { getStatementsBundleBySubject } from '@/services/backend/statements';
import { getTemplates } from '@/services/backend/templates';

vi.mock('@/services/backend/templates', () => ({ templatesUrl: 'templates', getTemplates: vi.fn() }));
vi.mock('@/services/backend/classes', () => ({ classesUrl: 'classes', getClassById: vi.fn() }));
vi.mock('@/services/backend/resources', () => ({ resourcesUrl: 'resources', getResource: vi.fn() }));
vi.mock('@/services/backend/statements', () => ({ statementsUrl: 'statements', getStatementsBundleBySubject: vi.fn() }));
vi.mock('@/services/backend/comparisons', () => ({ comparisonUrl: 'comparisons', getComparison: vi.fn(), getComparisonContents: vi.fn() }));

const getTemplatesMock = vi.mocked(getTemplates);
const getClassByIdMock = vi.mocked(getClassById);
const getResourceMock = vi.mocked(getResource);
const getBundleMock = vi.mocked(getStatementsBundleBySubject);

type TemplatesPage = Awaited<ReturnType<typeof getTemplates>>;
type ClassRecord = Awaited<ReturnType<typeof getClassById>>;

const pageOf = (...templates: { id: string }[]) => ({ content: templates }) as unknown as TemplatesPage;

describe('loadClassContext', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getClassByIdMock.mockImplementation(async (id) => ({ id, label: `Label of ${id}` }) as ClassRecord);
    });

    it('returns the template of each class and the labels of the classes that have a record', async () => {
        getTemplatesMock.mockImplementation(async (params) => (params?.targetClass === 'C1' ? pageOf({ id: 'R1' }) : pageOf()));

        const context = await loadClassContext([CLASSES.RESOURCE, 'C1', 'C2']);

        expect(context.templatesByClass.C1).toMatchObject({ id: 'R1' });
        expect(context.templatesByClass.C2).toBeUndefined();
        expect(context.classLabels).toEqual({ C1: 'Label of C1', C2: 'Label of C2' });
        // "Resource" has no class record
        expect(getClassByIdMock).not.toHaveBeenCalledWith(CLASSES.RESOURCE);
    });

    it('rejects when a template lookup fails, instead of reading the class as having no template', async () => {
        getTemplatesMock.mockImplementation(async (params) => {
            if (params?.targetClass === 'C2') {
                throw new Error('503');
            }
            return pageOf();
        });
        await expect(loadClassContext(['C1', 'C2'])).rejects.toThrow('503');
    });

    it('falls back to no label when only a label cannot be loaded', async () => {
        getTemplatesMock.mockResolvedValue(pageOf());
        getClassByIdMock.mockRejectedValue(new Error('404'));
        await expect(loadClassContext(['C1'])).resolves.toEqual({ templatesByClass: { C1: undefined }, classLabels: {} });
    });
});

describe('loadExtractionSource', () => {
    const statement = {
        id: 'S1',
        subject: { id: 'R1', label: 'Contribution 1', _class: 'resource', classes: ['Contribution'] },
        predicate: { id: 'P1', label: 'evaluation' },
        object: { id: 'R2', label: 'Evaluation 1', _class: 'resource', classes: ['C_eval'] },
    };

    beforeEach(() => {
        vi.clearAllMocks();
        getClassByIdMock.mockImplementation(async (id) => ({ id, label: `Label of ${id}` }) as ClassRecord);
        getTemplatesMock.mockResolvedValue(pageOf());
        getResourceMock.mockResolvedValue({ id: 'R1', label: 'Contribution 1', classes: ['Contribution'] } as Awaited<
            ReturnType<typeof getResource>
        >);
        getBundleMock.mockResolvedValue({ root: 'R1', statements: [statement] } as unknown as Awaited<
            ReturnType<typeof getStatementsBundleBySubject>
        >);
    });

    it('reads a resource from its subgraph, one level deeper than the analysis goes, with every class met in it', async () => {
        const source = await loadExtractionSource({ id: 'R1', maxDepth: 3 });

        expect(getBundleMock).toHaveBeenCalledExactlyOnceWith({ id: 'R1', maxLevel: 4 });
        expect(getComparison).not.toHaveBeenCalled();
        expect(source.kind).toBe('resource');
        expect(source.root).toEqual({ id: 'R1', label: 'Contribution 1', classes: ['Contribution'] });
        expect(source.statements).toEqual([statement]);
        // "Resource" applies to everything; the others were met on the way
        expect(Object.keys(source.templatesByClass).sort()).toEqual(['C_eval', 'Contribution', CLASSES.RESOURCE].sort());
        expect(source.classLabels).toEqual({ Contribution: 'Label of Contribution', C_eval: 'Label of C_eval' });
    });

    it('fails as a whole when one of its template lookups fails, so the page can offer to try again', async () => {
        getTemplatesMock.mockImplementation(async (params) => {
            if (params?.targetClass === 'C_eval') {
                throw new Error('503');
            }
            return pageOf();
        });
        await expect(loadExtractionSource({ id: 'R1', maxDepth: 3 })).rejects.toThrow('503');
    });
});
