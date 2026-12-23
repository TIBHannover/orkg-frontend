import { describe, expect, it } from 'vitest';

import { makeState } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { settleSelection, siblingProperty, stepSelection } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';

const { templates } = makeState();
const [first, second] = templates.R1.properties;
const property = (key: string) => ({ kind: 'property', templateId: 'R1', key }) as const;

describe('selectionNavigation', () => {
    it('finds the neighbours of a property and stops at either end', () => {
        expect(siblingProperty(templates, property(first.key), 1)).toEqual(property(second.key));
        expect(siblingProperty(templates, property(second.key), -1)).toEqual(property(first.key));
        expect(siblingProperty(templates, property(first.key), -1)).toBeNull();
        expect(siblingProperty(templates, property(second.key), 1)).toBeNull();
        expect(siblingProperty(templates, { kind: 'template', id: 'R1' }, 1)).toBeNull();
        expect(siblingProperty(templates, property('gone'), 1)).toBeNull();
    });

    it('steps from a template into its properties and back up from the first one', () => {
        expect(stepSelection(templates, { kind: 'template', id: 'R1' }, 1)).toEqual(property(first.key));
        expect(stepSelection(templates, { kind: 'template', id: 'R1' }, -1)).toBeNull();
        expect(stepSelection(templates, property(first.key), 1)).toEqual(property(second.key));
        expect(stepSelection(templates, property(first.key), -1)).toEqual({ kind: 'template', id: 'R1' });
        expect(stepSelection(templates, property(second.key), 1)).toBeNull();
        expect(stepSelection(templates, null, 1)).toBeNull();
    });

    it('lets a selection give way when what it points at is gone', () => {
        const selected = property(first.key);
        expect(settleSelection(templates, selected)).toBe(selected);
        expect(settleSelection(templates, property('gone'))).toEqual({ kind: 'template', id: 'R1' });
        expect(settleSelection(templates, { kind: 'property', templateId: 'gone', key: first.key })).toBeNull();
        expect(settleSelection(templates, { kind: 'template', id: 'gone' })).toBeNull();
        expect(settleSelection(templates, null)).toBeNull();
    });
});
