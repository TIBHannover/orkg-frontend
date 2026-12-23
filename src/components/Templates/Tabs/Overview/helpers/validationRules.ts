import { isNumberRange, isStringRange } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';

/** The validation rules of a property in a few words, or null when it has none; only the rules its range uses count. */
const summarizeValidationRules = (property: Pick<PropertyShapeDraft, 'range' | 'pattern' | 'minInclusive' | 'maxInclusive'>): string | null => {
    if (isStringRange(property.range)) {
        const pattern = property.pattern.trim();
        return pattern ? `Matches ${pattern}` : null;
    }
    if (isNumberRange(property.range)) {
        const min = property.minInclusive.trim();
        const max = property.maxInclusive.trim();
        if (min && max) {
            return `Between ${min} and ${max}`;
        }
        if (min) {
            return `At least ${min}`;
        }
        if (max) {
            return `At most ${max}`;
        }
    }
    return null;
};

export default summarizeValidationRules;
