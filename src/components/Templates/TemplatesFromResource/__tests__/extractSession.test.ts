import { applyClassesLabel, countOtherDescribedResources } from '@/components/Templates/TemplatesFromResource/ExtractSession/ExtractSessionContext';

describe('apply classes label', () => {
    it('names the source resource and omits the parenthetical when nothing else is described', () => {
        expect(applyClassesLabel('Contribution 1', 0)).toBe('Apply the templates to Contribution 1');
        expect(applyClassesLabel('Contribution 1', 1)).toBe('Apply the templates to Contribution 1 (and 1 other resource)');
        expect(applyClassesLabel('Contribution 1', 2)).toBe('Apply the templates to Contribution 1 (and 2 other resources)');
    });

    it('counts described resources other than the source once', () => {
        expect(
            countOtherDescribedResources('R1', {
                a: [
                    { id: 'R1', label: 'Contribution 1', classes: [] },
                    { id: 'R2', label: 'Other', classes: [] },
                ],
                b: [
                    { id: 'R2', label: 'Other', classes: [] },
                    { id: 'R3', label: 'Third', classes: [] },
                ],
            }),
        ).toBe(2);
    });
});
