import { describe, expect, it } from 'vitest';

import { makeState } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { propertyPlaceholders } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import {
    applyFieldEdit,
    findPropertyQuery,
    matchProperties,
    resolveTypedProperty,
    snapSelection,
    toDisplayOffset,
    toFormatDisplay,
    toRawOffset,
} from '@/components/Templates/TemplateEditor/helpers/formattedLabelField';

const { properties } = makeState().templates.R1; // paths Pps1 "path ps1" and Pps2 "path ps2"
const chip = (label: string) => `\u202F${label}\u202F`;
const ONE = chip('path ps1');
const TWO = chip('path ps2');

/** Apply to the format what the browser did to the text of the field. */
const edit = (format: string, nextText: string, caret: number) => applyFieldEdit(format, toFormatDisplay(format, properties), nextText, caret);

describe('formattedLabelField', () => {
    it('shows the property labels in place of the placeholders and never an id', () => {
        const display = toFormatDisplay('{Pps1} of {P404}', properties);
        expect(display.text).toBe(`${ONE} of ${chip('unknown property')}`);
        expect(display.segments.map(({ kind, isKnown }) => [kind, isKnown])).toEqual([
            ['chip', true],
            ['text', undefined],
            ['chip', false],
        ]);
        expect(toFormatDisplay('', properties)).toEqual({ text: '', segments: [] });
    });

    it('maps offsets between the field and the stored format, a chip counting as one position', () => {
        const format = 'a {Pps1} b';
        const display = toFormatDisplay(format, properties);
        const chipStart = 2;
        const chipEnd = chipStart + ONE.length;
        expect(toRawOffset(display, 0)).toBe(0);
        expect(toRawOffset(display, chipStart)).toBe(2);
        expect(toRawOffset(display, chipStart + 3)).toBe(8);
        expect(toRawOffset(display, chipEnd)).toBe(8);
        expect(toRawOffset(display, display.text.length)).toBe(format.length);
        expect(toDisplayOffset(display, 2)).toBe(chipStart);
        expect(toDisplayOffset(display, 5)).toBe(chipEnd);
        expect(toDisplayOffset(display, 8)).toBe(chipEnd);
        expect(toDisplayOffset(display, format.length)).toBe(display.text.length);
    });

    it('carries typed text over to the format', () => {
        expect(edit('', 'R', 1)).toEqual({ value: 'R', caret: 1 });
        expect(edit('{Pps1}', `${ONE} of`, ONE.length + 3)).toEqual({ value: '{Pps1} of', caret: 9 });
        expect(edit('{Pps1}', `x${ONE}`, 1)).toEqual({ value: 'x{Pps1}', caret: 1 });
        // typed where the next character is the same one: the caret says which of the two is new
        expect(edit('aa{Pps1}', `aaa${ONE}`, 1)).toEqual({ value: 'aaa{Pps1}', caret: 1 });
        expect(edit('ab', 'a\nb', 2)).toEqual({ value: 'a b', caret: 2 });
    });

    it('removes a whole chip when one of its characters is deleted', () => {
        const text = `${ONE} ${TWO}`;
        // Backspace behind the second chip
        expect(edit('{Pps1} {Pps2}', text.slice(0, -1), text.length - 1)).toEqual({ value: '{Pps1} ', caret: 7 });
        // Delete in front of the first chip
        expect(edit('{Pps1} {Pps2}', text.slice(1), 0)).toEqual({ value: ' {Pps2}', caret: 0 });
        // Backspace behind the first of two chips that touch: the padding of both looks the same
        const touching = `${ONE}${TWO}`;
        expect(edit('{Pps1}{Pps2}', `${touching.slice(0, ONE.length - 1)}${TWO}`, ONE.length - 1)).toEqual({ value: '{Pps2}', caret: 0 });
    });

    it('keeps a chip whole when text lands inside it or a selection cuts through it', () => {
        expect(edit('{Pps1}', `${ONE.slice(0, 3)}x${ONE.slice(3)}`, 4)).toEqual({ value: '{Pps1}x', caret: 7 });
        // "b" and half of the chip replaced by "y"
        expect(edit('ab{Pps1}c', `ay${ONE.slice(4)}c`, 2)).toEqual({ value: 'ayc', caret: 2 });
    });

    it('falls back to a plain comparison when the caret does not explain the change', () => {
        expect(edit('abc', 'ac', 0)).toEqual({ value: 'ac', caret: 1 });
    });

    it('keeps the caret and the ends of a selection out of the chips', () => {
        const display = toFormatDisplay('a{Pps1}b', properties);
        const start = 1;
        const end = 1 + ONE.length;
        // a click: the nearest edge
        expect(snapSelection(display, { start: start + 2, end: start + 2 })).toEqual({ start, end: start });
        expect(snapSelection(display, { start: end - 2, end: end - 2 })).toEqual({ start: end, end });
        // the arrow keys: on to the far edge
        expect(snapSelection(display, { start: start + 1, end: start + 1 }, { start, end: start })).toEqual({ start: end, end });
        expect(snapSelection(display, { start: end - 1, end: end - 1 }, { start: end, end })).toEqual({ start, end: start });
        // a dragged selection grows over the chip; Shift+Left shrinks it past the chip
        expect(snapSelection(display, { start: 0, end: start + 2 })).toEqual({ start: 0, end });
        expect(snapSelection(display, { start: 0, end: end - 1 }, { start: 0, end })).toEqual({ start: 0, end: start });
        expect(snapSelection(display, { start: 0, end: 1 })).toEqual({ start: 0, end: 1 });
    });

    it('finds the property the user is typing behind an open brace', () => {
        expect(findPropertyQuery('Result {pa', 10)).toEqual({ start: 7, end: 10, text: 'pa' });
        expect(findPropertyQuery('{', 1)).toEqual({ start: 0, end: 1, text: '' });
        expect(findPropertyQuery('{Pps1} of', 9)).toBeNull();
        expect(findPropertyQuery('plain', 5)).toBeNull();
        expect(findPropertyQuery('{pa', 0)).toBeNull();
    });

    it('matches properties by label, a leading match first, and resolves a typed name', () => {
        const placeholders = [
            ...propertyPlaceholders(properties),
            { key: 'k3', id: 'P3', label: 'ps1 note', placeholder: '{P3}' },
            { key: 'k4', id: 'P4', label: 'Unit', placeholder: '{P4}' },
        ];
        expect(matchProperties(placeholders, '').map((placeholder) => placeholder.id)).toEqual(['Pps1', 'Pps2', 'P3', 'P4']);
        expect(matchProperties(placeholders, 'PS1').map((placeholder) => placeholder.id)).toEqual(['P3', 'Pps1']);
        expect(matchProperties(placeholders, 'zzz')).toEqual([]);

        expect(resolveTypedProperty(placeholders, 'unit')?.id).toBe('P4');
        expect(resolveTypedProperty(placeholders, 'Pps2')?.id).toBe('Pps2');
        expect(resolveTypedProperty([...placeholders, { key: 'k5', id: 'P5', label: ' Padded ', placeholder: '{P5}' }], 'padded')?.id).toBe('P5');
        expect(resolveTypedProperty(placeholders, 'note')?.id).toBe('P3');
        expect(resolveTypedProperty(placeholders, 'path')).toBeNull();
        expect(resolveTypedProperty(placeholders, ' ')).toBeNull();
    });
});
