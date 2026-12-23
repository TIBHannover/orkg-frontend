import { describe, expect, it } from 'vitest';

import {
    isSystemClass,
    isSystemTemplate,
    SYSTEM_CLASS_MESSAGE,
    targetClassProblem,
} from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import { CLASSES, PROTECTED_TEMPLATE_CLASSES } from '@/constants/graphSettings';

describe('systemTemplates', () => {
    it('recognises the classes the ORKG relies on', () => {
        expect(isSystemClass(CLASSES.PAPER)).toBe(true);
        expect(isSystemClass(CLASSES.CONTRIBUTION)).toBe(true);
        expect(isSystemClass('C1234')).toBe(false);
        expect(isSystemClass(null)).toBe(false);
        expect(isSystemClass(undefined)).toBe(false);
    });

    it('also recognises the custom list of protected template classes', () => {
        expect(isSystemClass(PROTECTED_TEMPLATE_CLASSES.LEADERBOARD)).toBe(true);
        expect(isSystemClass(PROTECTED_TEMPLATE_CLASSES.QUANTITY_VALUE)).toBe(true);
        expect(isSystemTemplate({ targetClass: { id: PROTECTED_TEMPLATE_CLASSES.LEADERBOARD, label: 'Leaderboard' } })).toBe(true);
    });

    it('lets only curators use a protected class as the target class', () => {
        expect(targetClassProblem(PROTECTED_TEMPLATE_CLASSES.QUANTITY_VALUE, false)).toBe(SYSTEM_CLASS_MESSAGE);
        expect(targetClassProblem(PROTECTED_TEMPLATE_CLASSES.QUANTITY_VALUE, true)).toBeNull();
        expect(targetClassProblem('C1234', false)).toBeNull();
    });

    it('marks a template by its target class', () => {
        expect(isSystemTemplate({ targetClass: { id: CLASSES.PAPER, label: 'Paper' } })).toBe(true);
        expect(isSystemTemplate({ targetClass: { id: 'C1', label: 'Class C1' } })).toBe(false);
        expect(isSystemTemplate({ targetClass: null })).toBe(false);
        expect(isSystemTemplate(undefined)).toBe(false);
    });
});
