import { Label } from '@heroui/react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useEffect } from 'react';

import EditorStoryProviders from '@/components/Templates/TemplateEditor/__stories__/EditorStoryProviders';
import { makeProperty, makeTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import FormattedLabelEditor from '@/components/Templates/TemplateEditor/FormattedLabelEditor/FormattedLabelEditor';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import TemplateEditorProvider from '@/components/Templates/TemplateEditor/TemplateEditorProvider/TemplateEditorProvider';
import { CLASSES } from '@/constants/graphSettings';

const measurement = makeTemplate({
    id: 'R2',
    label: 'Measurement',
    isClosed: true,
    targetClass: { _class: 'class', id: 'C2', label: 'Measurement' },
    properties: [
        makeProperty({ id: '5', label: 'value', type: 'number_literal', datatype: { _class: 'class', id: CLASSES.DECIMAL, label: 'Decimal' } }),
        makeProperty({ id: '6', label: 'unit', type: 'resource', _class: { id: 'C4', label: 'Unit' } }),
        makeProperty({ id: '7', label: 'measured on', type: 'other_literal', datatype: { _class: 'class', id: CLASSES.DATE, label: 'Date' } }),
    ],
});

type DemoProps = {
    formattedLabel: string;
    isEditMode: boolean;
    /** The inspector is 400px wide by default, minus its padding. */
    width: number;
};

/** A loaded template only has the format switched on when it has one; the editor is shown once it is on, so switch it on as the app would. */
const SwitchFormatOn = () => {
    const { draft, update } = useTemplateDraft();
    useEffect(() => {
        if (draft && !draft.hasLabelFormat) {
            update({ hasLabelFormat: true });
        }
    }, [draft, update]);
    return null;
};

const Demo = ({ formattedLabel, isEditMode, width }: DemoProps) => (
    <EditorStoryProviders isEditMode={isEditMode}>
        <TemplateEditorProvider rootId="R2" initialTemplates={[{ ...measurement, formattedLabel }]} graphResolution="manual">
            <SwitchFormatOn />
            <div style={{ width }} className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-3">
                <Label htmlFor="story-format" className="text-xs font-semibold text-muted">
                    Formatted label
                </Label>
                <FormattedLabelEditor inputId="story-format" />
            </div>
        </TemplateEditorProvider>
    </EditorStoryProviders>
);

const meta: Meta<typeof Demo> = {
    title: 'Templates/TemplateEditor/FormattedLabelEditor',
    component: Demo,
    parameters: { layout: 'padded' },
};

export default meta;

type Story = StoryObj<typeof Demo>;

export const InTheInspector: Story = { args: { formattedLabel: '{P5} {P6}', isEditMode: true, width: 376 } };

export const UnknownPlaceholder: Story = { args: { formattedLabel: '{P5} {P404} of {P6}', isEditMode: true, width: 640 } };

export const Empty: Story = { args: { formattedLabel: '', isEditMode: true, width: 376 } };

export const NarrowAndLong: Story = { args: { formattedLabel: '{P5} {P6}, measured on {P7} ({P5} {P6})', isEditMode: true, width: 296 } };

export const ReadOnly: Story = { args: { formattedLabel: '{P5} {P6}', isEditMode: false, width: 376 } };
