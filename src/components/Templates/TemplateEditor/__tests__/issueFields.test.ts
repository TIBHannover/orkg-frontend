import { describe, expect, it } from 'vitest';

import {
    firstIssueFieldId,
    inspectorFieldId,
    issueForField,
    issuesForSection,
    templateLevelIssues,
} from '@/components/Templates/TemplateEditor/helpers/issueFields';
import type { IssueCode, ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';

const issue = (code: IssueCode, level: ValidationIssue['level'], propertyKey?: string): ValidationIssue => ({
    code,
    level,
    templateId: 'R1',
    propertyKey,
    message: code,
});

describe('issueFields', () => {
    it('shows a field its error ahead of its warning', () => {
        const issues = [issue('DUPLICATE_PREDICATE', 'warning', 'k1'), issue('MISSING_PATH', 'error', 'k1')];
        expect(issueForField(issues, 'path')?.code).toBe('MISSING_PATH');
        expect(issueForField([issues[0]], 'path')?.code).toBe('DUPLICATE_PREDICATE');
        expect(issueForField(issues, 'pattern')).toBeUndefined();
    });

    it('marks both ends of a value range for one issue', () => {
        const issues = [issue('INCLUSIVE_INVERTED', 'error', 'k1')];
        expect(issueForField(issues, 'minInclusive')).toBe(issues[0]);
        expect(issueForField(issues, 'maxInclusive')).toBe(issues[0]);
        expect(issuesForSection(issues, 'constraints')).toHaveLength(1);
        expect(issuesForSection(issues, 'definition')).toHaveLength(0);
    });

    it('leads to the field of the first error, then to the first warning', () => {
        const issues = [issue('FORMAT_EMPTY', 'warning'), issue('MISSING_TARGET_CLASS', 'error')];
        expect(firstIssueFieldId(issues, 'R1')).toBe(inspectorFieldId('targetClass', 'R1'));
        expect(firstIssueFieldId([issues[0]], 'R1')).toBe(inspectorFieldId('formattedLabel', 'R1'));
        expect(firstIssueFieldId([], 'R1')).toBeNull();
    });

    it('separates the issues of a template from those of its properties', () => {
        const issues = [issue('MISSING_LABEL', 'error'), issue('DUPLICATE_PREDICATE', 'warning', 'k1'), issue('MISSING_PATH', 'error', 'k2')];
        expect(templateLevelIssues(issues).map(({ code }) => code)).toEqual(['MISSING_LABEL']);
    });
});
