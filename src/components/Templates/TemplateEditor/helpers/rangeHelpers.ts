import type { OptionType } from '@/components/Autocomplete/types';
import type { EntityRef, PropertyRange, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import DATA_TYPES, { NUMBER_DATATYPE_CLASS_IDS } from '@/constants/DataTypes';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';

/**
 * The classes the backend treats as literal datatypes, each with the name of the XSD datatype it
 * stands for: every literal of DATA_TYPES (the value types the range picker offers) plus the XSD
 * classes without an input form of their own. A range with one of these is a literal and travels as
 * `datatype`; every other class travels as `class`.
 */
export const XSD_NAME_BY_DATATYPE_ID: Record<string, string> = {
    ...Object.fromEntries(
        DATA_TYPES.filter((dataType) => dataType._class === ENTITIES.LITERAL).map((dataType) => [
            dataType.classId,
            dataType.type.replace(/^xsd:/, ''),
        ]),
    ),
    [CLASSES.FLOAT]: 'float',
    [CLASSES.LONG]: 'long',
    [CLASSES.INT]: 'int',
    [CLASSES.SHORT]: 'short',
    [CLASSES.BYTE]: 'byte',
    [CLASSES.NON_POSITIVE_INTEGER]: 'nonPositiveInteger',
    [CLASSES.NON_NEGATIVE_INTEGER]: 'nonNegativeInteger',
    [CLASSES.POSITIVE_INTEGER]: 'positiveInteger',
    [CLASSES.NEGATIVE_INTEGER]: 'negativeInteger',
    [CLASSES.UNSIGNED_LONG]: 'unsignedLong',
    [CLASSES.UNSIGNED_INT]: 'unsignedInt',
    [CLASSES.UNSIGNED_SHORT]: 'unsignedShort',
    [CLASSES.UNSIGNED_BYTE]: 'unsignedByte',
    [CLASSES.HEX_BINARY]: 'hexBinary',
    [CLASSES.BASE64_BINARY]: 'base64Binary',
    [CLASSES.NORMALIZED_STRING]: 'normalizedString',
    [CLASSES.TOKEN]: 'token',
    [CLASSES.LANGUAGE]: 'language',
};

export const DATATYPE_IDS = new Set<string>(Object.keys(XSD_NAME_BY_DATATYPE_ID));

export const isDatatypeId = (id: string | undefined | null): boolean => !!id && DATATYPE_IDS.has(id);

/** Why a literal datatype is refused as the target class of a template. */
export const DATATYPE_CLASS_MESSAGE = 'A literal datatype cannot have a template: its values are literals, not resources.';

/** A value type offered to the user; L = literal datatype, C = a class with an editor of its own (List, Table, …). */
export type ValueTypeOption = { id: string; label: string; kind: 'L' | 'C' };

const VALUE_TYPES = DATA_TYPES.filter((dt) => dt.classId !== CLASSES.RESOURCE);

/** The value types of the range picker: the literal datatypes first, then the classes. */
export const VALUE_TYPE_OPTIONS: ValueTypeOption[] = [
    ...VALUE_TYPES.filter((dt) => dt._class === ENTITIES.LITERAL),
    ...VALUE_TYPES.filter((dt) => dt._class !== ENTITIES.LITERAL),
].map((dt) => ({ id: dt.classId, label: dt.name, kind: dt._class === ENTITIES.LITERAL ? 'L' : 'C' }));

/** Options offered by default in the range picker: the value types and the generic Resource class. */
export const RANGE_DEFAULT_OPTIONS: OptionType[] = [
    ...VALUE_TYPE_OPTIONS.map(({ id, label }) => ({ id, label })),
    { label: 'Resource', id: CLASSES.RESOURCE },
];

export const toEntityRef = (option: { id: string; label: string; _class?: string | null; uri?: string | null }): EntityRef => ({
    id: option.id,
    label: option.label,
    ...(option._class ? { _class: option._class as EntityRef['_class'] } : {}),
    ...(option.uri ? { uri: option.uri } : {}),
});

export const toRange = (option: { id: string; label: string; _class?: string | null; uri?: string | null } | null | undefined): PropertyRange => {
    if (!option?.id) {
        return { kind: 'none' };
    }
    if (DATATYPE_IDS.has(option.id)) {
        return { kind: 'datatype', datatype: toEntityRef(option) };
    }
    return { kind: 'class', class: { ...toEntityRef(option), _class: ENTITIES.CLASS } };
};

export const rangeToRef = (range: PropertyRange): EntityRef | null => {
    if (range.kind === 'datatype') {
        return range.datatype;
    }
    if (range.kind === 'class') {
        return range.class;
    }
    return null;
};

/** The class a range links to a template of: any class but Resource, the universal class. */
export const linkedClass = (range: PropertyRange): EntityRef | null =>
    range.kind === 'class' && range.class.id !== CLASSES.RESOURCE ? range.class : null;

export const linkedClassIds = (draft: Pick<TemplateDraft, 'properties'>): string[] =>
    draft.properties.flatMap((property) => linkedClass(property.range)?.id ?? []);

export const isStringRange = (range: PropertyRange) => range.kind === 'datatype' && range.datatype.id === CLASSES.STRING;

export const isNumberRange = (range: PropertyRange) => range.kind === 'datatype' && NUMBER_DATATYPE_CLASS_IDS.has(range.datatype.id);

export type RangeBadge = 'L' | 'C' | 'R';

/** Short badge shown next to a range: L for literal datatypes, C for classes, R for "any resource". */
export const getRangeBadge = (range: PropertyRange): RangeBadge | null => {
    if (range.kind === 'datatype') {
        return 'L';
    }
    if (range.kind === 'class') {
        return range.class.id === CLASSES.RESOURCE ? 'R' : 'C';
    }
    return null;
};
