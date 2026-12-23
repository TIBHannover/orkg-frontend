import { describe, expect, it } from 'vitest';

import { makeState } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import {
    describeFormattedLabel,
    insertPlaceholder,
    parseFormattedLabel,
    placeholderIds,
    propertyPlaceholders,
    removeUnknownPlaceholders,
    renamePlaceholders,
    resolveLabelPlaceholders,
} from '@/components/Templates/TemplateEditor/helpers/formattedLabel';

const { properties } = makeState().templates.R1; // paths Pps1 "path ps1" and Pps2 "path ps2"

describe('formattedLabel', () => {
    it('splits a format into text and placeholders and resolves the property labels', () => {
        expect(parseFormattedLabel('{Pps1} of {P404}', properties)).toEqual([
            { kind: 'placeholder', id: 'Pps1', label: 'path ps1', start: 0 },
            { kind: 'text', value: ' of ', start: 6 },
            { kind: 'placeholder', id: 'P404', label: null, start: 10 },
        ]);
        expect(parseFormattedLabel('plain', properties)).toEqual([{ kind: 'text', value: 'plain', start: 0 }]);
        expect(parseFormattedLabel('', properties)).toEqual([]);
    });

    it('offers a placeholder for every property that has a predicate', () => {
        expect(propertyPlaceholders([...properties, { ...properties[0], key: 'no-path', path: null }])).toEqual([
            { key: properties[0].key, id: 'Pps1', label: 'path ps1', placeholder: '{Pps1}' },
            { key: properties[1].key, id: 'Pps2', label: 'path ps2', placeholder: '{Pps2}' },
        ]);
    });

    it('lists placeholder ids with repetitions and ignores stray braces', () => {
        expect(placeholderIds('{Pps1}{Pps1} {} x {Pps2')).toEqual(['Pps1', 'Pps1']);
    });

    it('inserts a placeholder at the caret, separated from words and other placeholders', () => {
        expect(insertPlaceholder('', '{P1}', 0, 0)).toEqual({ value: '{P1}', caret: 4 });
        expect(insertPlaceholder('Value', '{P1}', 5, 5)).toEqual({ value: 'Value {P1}', caret: 10 });
        expect(insertPlaceholder('{P2}', '{P1}', 0, 0)).toEqual({ value: '{P1} {P2}', caret: 5 });
        expect(insertPlaceholder('{P2}', '{P1}', 4, 4)).toEqual({ value: '{P2} {P1}', caret: 9 });
        // inserted before an existing space, the caret moves behind that space so typing continues after it
        expect(insertPlaceholder('{P5} {P6}', '{P7}', 4, 4)).toEqual({ value: '{P5} {P7} {P6}', caret: 10 });
        expect(insertPlaceholder('Größe: ', '{P1}', 7, 7)).toEqual({ value: 'Größe: {P1}', caret: 11 });
        // the selection is replaced, and punctuation needs no space
        expect(insertPlaceholder('a (x) b', '{P1}', 3, 4)).toEqual({ value: 'a ({P1}) b', caret: 7 });
    });

    it('describes a format with property labels for a reader, without any id', () => {
        expect(describeFormattedLabel('{Pps1} - {Pps2} ({P404})', properties)).toBe('{path ps1} - {path ps2} ({unknown property})');
    });

    it('points placeholders at other ids', () => {
        expect(renamePlaceholders('{Pps1} of {Pps2} and {Pps1}', { Pps1: 'P9' })).toBe('{P9} of {Pps2} and {P9}');
        expect(renamePlaceholders('{Pps1}', { toString: 'P9' })).toBe('{Pps1}');
        expect(renamePlaceholders('Pps1 {Pps2}', { Pps1: 'P9' })).toBe('Pps1 {Pps2}');
    });

    it('turns placeholders that name a property by its label into its id', () => {
        expect(resolveLabelPlaceholders('{Path PS1} of {Pps2} ({ path ps2 }, {nope})', properties)).toBe('{Pps1} of {Pps2} ({Pps2}, {nope})');
        expect(resolveLabelPlaceholders('{pps1} { PPS2 }', properties)).toBe('{Pps1} {Pps2}');
    });

    it('removes the placeholders no property answers to, and the gap they leave', () => {
        expect(removeUnknownPlaceholders('{Pps1} {P404} of {Pps2}', properties)).toBe('{Pps1} of {Pps2}');
        expect(removeUnknownPlaceholders('{P404} {Pps1}', properties)).toBe('{Pps1}');
        expect(removeUnknownPlaceholders('{Pps1}  x', properties)).toBe('{Pps1}  x');
    });
});
