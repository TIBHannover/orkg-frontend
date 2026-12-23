import { describe, expect, it } from 'vitest';

import { makeState } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { buildTemplateRequest, buildTemplateUpdateRequest } from '@/components/Templates/TemplateEditor/helpers/buildTemplateRequest';
import { createEmptyPropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { CLASSES } from '@/constants/graphSettings';
import { toTemplatePropertyRequest } from '@/services/backend/mapTemplateProperty';

describe('buildTemplateRequest', () => {
    it('maps a draft onto the create payload, one variant per range kind', () => {
        const draft = makeState().templates.R1;
        const request = buildTemplateRequest({ ...draft, hasLabelFormat: true, formattedLabel: '{Pps1}' });

        expect(request).toMatchObject({
            label: 'Template R1',
            description: null,
            formattedLabel: '{Pps1}',
            targetClass: 'C1',
            relations: { researchFields: [], researchProblems: [] },
            isClosed: false,
        });
        expect(request.properties[0]).toEqual({
            label: 'Property ps1',
            placeholder: '',
            description: '',
            minCount: 1,
            maxCount: 1,
            path: 'Pps1',
            datatype: CLASSES.STRING,
            pattern: '^a$',
        });
        expect(request.properties[1]).toEqual({
            label: 'Property ps2',
            placeholder: '',
            description: '',
            minCount: 1,
            maxCount: 1,
            path: 'Pps2',
            _class: 'C2',
        });
    });

    it('sends explicit nulls for cleared description and formatted label and drops provenance on update', () => {
        const draft = makeState().templates.R1;
        const request = buildTemplateUpdateRequest({ ...draft, description: '', hasLabelFormat: false, formattedLabel: '{P1}' });
        expect(request.description).toBeNull();
        expect(request.formattedLabel).toBeNull();
        expect(request).not.toHaveProperty('observatories');
        expect(request).not.toHaveProperty('organizations');
    });

    it('sends every XSD datatype as a literal and keeps the constraints of a Float', () => {
        const day = createEmptyPropertyShapeDraft({
            path: { id: 'P1', label: 'p' },
            range: { kind: 'datatype', datatype: { id: CLASSES.G_DAY, label: 'Gregorian day' } },
        });
        const float = createEmptyPropertyShapeDraft({
            path: { id: 'P2', label: 'q' },
            range: { kind: 'datatype', datatype: { id: CLASSES.FLOAT, label: 'Float' } },
            minInclusive: '0.5',
            maxInclusive: '1',
        });
        const [dayParams, floatParams] = buildTemplateRequest({ ...makeState().templates.R1, properties: [day, float] }).properties;
        expect(dayParams).toMatchObject({ datatype: CLASSES.G_DAY });
        expect(dayParams).not.toHaveProperty('_class');
        expect(toTemplatePropertyRequest(dayParams)).toEqual({
            label: 'Property shape',
            description: '',
            placeholder: '',
            path: 'P1',
            minCount: 0,
            datatype: CLASSES.G_DAY,
        });
        expect(toTemplatePropertyRequest(floatParams)).toMatchObject({ datatype: CLASSES.FLOAT, minInclusive: 0.5, maxInclusive: 1 });
    });

    it('produces number constraints only for numeric datatypes and lets the mapper coerce them', () => {
        const property = createEmptyPropertyShapeDraft({
            path: { id: 'P1', label: 'p' },
            range: { kind: 'datatype', datatype: { id: CLASSES.INTEGER, label: 'Integer' } },
            minInclusive: '2',
            maxInclusive: '',
        });
        const [params] = buildTemplateRequest({ ...makeState().templates.R1, properties: [property] }).properties;
        expect(params).toMatchObject({ datatype: CLASSES.INTEGER, minInclusive: '2', maxInclusive: '' });
        expect(toTemplatePropertyRequest(params)).toMatchObject({ datatype: CLASSES.INTEGER, minInclusive: 2, maxInclusive: null });

        const untyped = createEmptyPropertyShapeDraft({ path: { id: 'P2', label: 'q' } });
        const [untypedParams] = buildTemplateRequest({ ...makeState().templates.R1, properties: [untyped] }).properties;
        expect(untypedParams).not.toHaveProperty('datatype');
        expect(untypedParams).not.toHaveProperty('_class');
        expect(untypedParams).not.toHaveProperty('pattern');
        expect(untypedParams.label).toBe('Property shape');
    });
});
