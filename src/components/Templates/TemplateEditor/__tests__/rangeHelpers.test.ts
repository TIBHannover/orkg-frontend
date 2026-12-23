import { describe, expect, it } from 'vitest';

import {
    DATATYPE_IDS,
    getRangeBadge,
    isDatatypeId,
    isNumberRange,
    RANGE_DEFAULT_OPTIONS,
    toRange,
    VALUE_TYPE_OPTIONS,
} from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import DATA_TYPES from '@/constants/DataTypes';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';

describe('rangeHelpers', () => {
    it('treats every literal of DATA_TYPES and every XSD class as a datatype, everything else as a class', () => {
        DATA_TYPES.filter((dt) => dt._class === ENTITIES.LITERAL).forEach((dt) => {
            expect(toRange({ id: dt.classId, label: dt.name })).toEqual({ kind: 'datatype', datatype: { id: dt.classId, label: dt.name } });
        });
        expect(toRange({ id: CLASSES.G_DAY, label: 'Gregorian day' }).kind).toBe('datatype');
        expect(toRange({ id: CLASSES.FLOAT, label: 'Float' }).kind).toBe('datatype');
        expect(isDatatypeId(CLASSES.NON_NEGATIVE_INTEGER)).toBe(true);
        expect(DATATYPE_IDS.has(CLASSES.LIST)).toBe(false);

        expect(toRange({ id: CLASSES.LIST, label: 'List' })).toEqual({
            kind: 'class',
            class: { id: CLASSES.LIST, label: 'List', _class: ENTITIES.CLASS },
        });
        expect(toRange({ id: 'C123', label: 'Measurement' }).kind).toBe('class');
        expect(toRange({ id: CLASSES.RESOURCE, label: 'Resource' }).kind).toBe('class');
        expect(toRange(null)).toEqual({ kind: 'none' });
    });

    it('badges literals L, classes C and the generic resource R', () => {
        expect(getRangeBadge(toRange({ id: CLASSES.G_DAY, label: 'Gregorian day' }))).toBe('L');
        expect(getRangeBadge(toRange({ id: CLASSES.CSVW_TABLE, label: 'Table' }))).toBe('C');
        expect(getRangeBadge(toRange({ id: CLASSES.RESOURCE, label: 'Resource' }))).toBe('R');
        expect(getRangeBadge({ kind: 'none' })).toBeNull();
    });

    it('offers the literal datatypes first and the classes after them, each with its badge', () => {
        const kinds = VALUE_TYPE_OPTIONS.map((option) => option.kind);
        expect(kinds.indexOf('C')).toBe(kinds.lastIndexOf('L') + 1);
        expect(VALUE_TYPE_OPTIONS.find((option) => option.id === CLASSES.G_DAY)).toMatchObject({ label: 'Gregorian day', kind: 'L' });
        expect(VALUE_TYPE_OPTIONS.find((option) => option.id === CLASSES.LIST)).toMatchObject({ label: 'List', kind: 'C' });
        expect(VALUE_TYPE_OPTIONS.some((option) => option.id === CLASSES.RESOURCE)).toBe(false);
        expect(RANGE_DEFAULT_OPTIONS.at(-1)).toEqual({ id: CLASSES.RESOURCE, label: 'Resource' });
    });

    it('lets only the number literals carry min/max constraints', () => {
        expect(isNumberRange(toRange({ id: CLASSES.FLOAT, label: 'Float' }))).toBe(true);
        expect(isNumberRange(toRange({ id: CLASSES.INTEGER, label: 'Integer' }))).toBe(true);
        expect(isNumberRange(toRange({ id: CLASSES.LONG, label: 'Long' }))).toBe(false);
    });
});
