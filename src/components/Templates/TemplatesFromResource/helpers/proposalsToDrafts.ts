import { createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import type { ExtractionResult, TemplateProposal } from '@/components/Templates/TemplatesFromResource/helpers/types';

/**
 * The proposals as editor drafts, the analysed resource (depth 0) first.
 *
 * A new class already carries a `tmp-class-…` id. It becomes one pending ref — the same object on
 * the target class and on every range that points at it — so Save creates the class once and
 * rewrites every use. Existing classes are left as they are. Nothing is created here.
 */
export const proposalsToDrafts = (proposals: TemplateProposal[]): TemplateDraft[] => {
    const pendingById = new Map<string, EntityRef>();
    const pendingClass = (ref: EntityRef): EntityRef => {
        const existing = pendingById.get(ref.id);
        if (existing) {
            return existing;
        }
        const created = createPendingRef('class', { label: ref.label });
        // the proposal's id is already shared; keep it and only attach the pending payload
        const shared: EntityRef = { ...created, id: ref.id };
        pendingById.set(ref.id, shared);
        return shared;
    };

    proposals.forEach((proposal) => {
        const target = proposal.draft.targetClass;
        if (proposal.isNewClass && target && isTemporaryId(target.id)) {
            pendingClass(target);
        }
    });

    return [...proposals]
        .sort((left, right) => left.depth - right.depth)
        .map((proposal) => {
            const target = proposal.draft.targetClass;
            const targetClass = target && isTemporaryId(target.id) ? pendingClass(target) : target;
            const properties = proposal.draft.properties.map((property) => {
                if (property.range.kind !== 'class' || !isTemporaryId(property.range.class.id)) {
                    return property;
                }
                return { ...property, range: { kind: 'class' as const, class: pendingClass(property.range.class) } };
            });
            return { ...proposal.draft, isNew: true, targetClass, properties };
        });
};

/** Drafts plus the described resources of each proposal, keyed by the draft id Save will know. */
export const prepareExtractedSession = (result: ExtractionResult) => ({
    drafts: proposalsToDrafts(result.proposals),
    resourcesByDraftId: Object.fromEntries(result.proposals.map((proposal) => [proposal.key, proposal.resources])),
    source: result.root,
});
