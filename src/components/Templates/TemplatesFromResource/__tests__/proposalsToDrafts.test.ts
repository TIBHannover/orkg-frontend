import { collectPendingEntities } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import type { PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import { extractTemplateProposals } from '@/components/Templates/TemplatesFromResource/helpers/extractTemplateProposals';
import { proposalsToDrafts } from '@/components/Templates/TemplatesFromResource/helpers/proposalsToDrafts';
import type { ExtractionInput } from '@/components/Templates/TemplatesFromResource/helpers/types';
import { CLASSES } from '@/constants/graphSettings';
import type { Statement } from '@/services/backend/types';

type Thing = Statement['object'];

const resource = (id: string, label: string, classes: string[] = []): Thing => ({ _class: 'resource', id, label, classes }) as Thing;
const literal = (label: string): Thing => ({ _class: 'literal', id: `L-${label}`, label, datatype: 'xsd:string' }) as Thing;
const statement = (subject: Thing, predicate: { id: string; label: string }, object: Thing): Statement =>
    ({ id: `S-${subject.id}-${predicate.id}-${object.id}`, subject, predicate, object }) as unknown as Statement;

const classOf = (range: PropertyRange) => (range.kind === 'class' ? range.class : null);

describe('proposalsToDrafts', () => {
    it('shares one pending class ref across the target class and every range that uses it', () => {
        const root = resource('R1', 'Contribution', [CLASSES.CONTRIBUTION]);
        const child = resource('R_child', 'A child');
        const input: ExtractionInput = {
            root: { id: 'R1', label: 'Contribution', classes: [CLASSES.CONTRIBUTION] },
            statements: [
                statement(root, { id: 'P_child', label: 'child' }, child),
                statement(child, { id: 'P_name', label: 'name' }, literal('Ada')),
            ],
            templatesByClass: {},
            classLabels: {},
        };
        const { proposals } = extractTemplateProposals(input);
        const drafts = proposalsToDrafts([...proposals].reverse());

        expect(drafts.map((draft) => draft.id)).toEqual(proposals.map((proposal) => proposal.key));
        expect(drafts.every((draft) => draft.isNew)).toBe(true);

        const [rootDraft, childDraft] = drafts;
        expect(rootDraft.targetClass?.pending).toMatchObject({ kind: 'class' });
        expect(childDraft.targetClass?.pending).toMatchObject({ kind: 'class' });
        expect(rootDraft.targetClass?.id).toBe(proposals[0].draft.targetClass?.id);
        expect(childDraft.targetClass?.id).toBe(proposals[1].draft.targetClass?.id);

        const childRange = classOf(rootDraft.properties[0].range);
        expect(childRange).toBe(childDraft.targetClass);
        expect(childRange?.pending?.kind).toBe('class');

        const pending = collectPendingEntities(drafts);
        expect(pending).toHaveLength(2);
        expect(pending.map((entity) => entity.id).sort()).toEqual([rootDraft.targetClass!.id, childDraft.targetClass!.id].sort());
    });

    it('leaves an existing class as a plain ref', () => {
        const root = resource('R1', 'Thing', ['C_free']);
        const child = resource('R_child', 'Run', ['C_eval']);
        const input: ExtractionInput = {
            root: { id: 'R1', label: 'Thing', classes: ['C_free'] },
            statements: [statement(root, { id: 'P_run', label: 'run' }, child), statement(child, { id: 'P_name', label: 'name' }, literal('F1'))],
            templatesByClass: {},
            classLabels: { C_free: 'Free', C_eval: 'Evaluation' },
        };
        const [rootDraft, childDraft] = proposalsToDrafts(extractTemplateProposals(input).proposals);
        expect(rootDraft.targetClass).toEqual({ id: 'C_free', label: 'Free', _class: 'class' });
        expect(rootDraft.targetClass?.pending).toBeUndefined();
        expect(childDraft.targetClass).toEqual({ id: 'C_eval', label: 'Evaluation', _class: 'class' });
        expect(classOf(rootDraft.properties[0].range)).toEqual(childDraft.targetClass);
        expect(collectPendingEntities([rootDraft, childDraft])).toEqual([]);
    });
});
