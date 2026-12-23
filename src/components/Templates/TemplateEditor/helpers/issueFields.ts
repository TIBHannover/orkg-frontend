import type { IssueCode, ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';

export type InspectorFieldId =
    | 'label'
    | 'targetClass'
    | 'properties'
    | 'formattedLabel'
    | 'path'
    | 'cardinality'
    | 'pattern'
    | 'minInclusive'
    | 'maxInclusive';

export type InspectorSectionId = 'identity' | 'properties' | 'behaviour' | 'definition' | 'constraints';

/** Where the inspector reports each validation issue: the fields it marks and the section that counts it. */
export const ISSUE_FIELDS: Record<IssueCode, { fields: InspectorFieldId[]; section: InspectorSectionId }> = {
    MISSING_LABEL: { fields: ['label'], section: 'identity' },
    MISSING_TARGET_CLASS: { fields: ['targetClass'], section: 'identity' },
    TARGET_CLASS_IS_DATATYPE: { fields: ['targetClass'], section: 'identity' },
    CLASS_ALREADY_HAS_TEMPLATE: { fields: ['targetClass'], section: 'identity' },
    NO_PROPERTIES: { fields: ['properties'], section: 'properties' },
    FORMAT_EMPTY: { fields: ['formattedLabel'], section: 'behaviour' },
    FORMAT_NO_PLACEHOLDER: { fields: ['formattedLabel'], section: 'behaviour' },
    FORMAT_UNKNOWN_PLACEHOLDER: { fields: ['formattedLabel'], section: 'behaviour' },
    MISSING_PATH: { fields: ['path'], section: 'definition' },
    DUPLICATE_PREDICATE: { fields: ['path'], section: 'definition' },
    MIN_GT_MAX: { fields: ['cardinality'], section: 'definition' },
    INVALID_PATTERN: { fields: ['pattern'], section: 'constraints' },
    INVALID_INCLUSIVE: { fields: ['minInclusive', 'maxInclusive'], section: 'constraints' },
    INCLUSIVE_INVERTED: { fields: ['minInclusive', 'maxInclusive'], section: 'constraints' },
};

const firstByLevel = (issues: ValidationIssue[]): ValidationIssue | undefined => issues.find((issue) => issue.level === 'error') ?? issues[0];

export const issuesForField = (issues: ValidationIssue[], field: InspectorFieldId): ValidationIssue[] =>
    issues.filter((issue) => ISSUE_FIELDS[issue.code].fields.includes(field));

/** The one issue a field shows: its first error, or its first warning when it has no error. */
export const issueForField = (issues: ValidationIssue[], field: InspectorFieldId): ValidationIssue | undefined =>
    firstByLevel(issuesForField(issues, field));

export const issuesForSection = (issues: ValidationIssue[], section: InspectorSectionId): ValidationIssue[] =>
    issues.filter((issue) => ISSUE_FIELDS[issue.code].section === section);

/** The issues of the template itself, without those of its properties. */
export const templateLevelIssues = (issues: ValidationIssue[]): ValidationIssue[] => issues.filter((issue) => !issue.propertyKey);

/** Every field of the inspector forms: those an issue can be reported at, and the others. */
export type InspectorInputId = InspectorFieldId | 'description' | 'range' | 'placeholder' | 'researchFields' | 'researchProblems';

/** Id of the element behind a field of the inspector forms, so an issue can lead to it. `ownerId` is the template id or the property key. */
export const inspectorFieldId = (field: InspectorInputId, ownerId: string): string => `inspector-${ownerId}-${field}`;

/** The element of the first field an issue points at, for the template (its id) or the property (its key) the issues belong to. */
export const firstIssueFieldId = (issues: ValidationIssue[], ownerId: string): string | null => {
    const first = firstByLevel(issues);
    return first ? inspectorFieldId(ISSUE_FIELDS[first.code].fields[0], ownerId) : null;
};
