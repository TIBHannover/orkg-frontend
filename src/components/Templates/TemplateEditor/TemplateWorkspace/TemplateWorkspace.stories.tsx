import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import EditorStoryProviders from '@/components/Templates/TemplateEditor/__stories__/EditorStoryProviders';
import { makeProperty, makeTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import TemplateEditorProvider from '@/components/Templates/TemplateEditor/TemplateEditorProvider/TemplateEditorProvider';
import TemplateWorkspace from '@/components/Templates/TemplateEditor/TemplateWorkspace/TemplateWorkspace';
import { CLASSES } from '@/constants/graphSettings';
import type { Template } from '@/services/backend/types';

const measurementTemplates: Template[] = [
    makeTemplate({
        id: 'R1',
        label: 'Experiment',
        targetClass: { _class: 'class', id: 'C1', label: 'Experiment' },
        properties: [
            makeProperty({
                id: '1',
                label: 'has title',
                type: 'string_literal',
                datatype: { _class: 'class', id: CLASSES.STRING, label: 'String' },
                pattern: '',
            }),
            makeProperty({
                id: '2',
                label: 'sample size',
                type: 'number_literal',
                datatype: { _class: 'class', id: CLASSES.INTEGER, label: 'Integer' },
                minInclusive: 1,
            }),
            makeProperty({ id: '3', label: 'has measurement', type: 'resource', _class: { id: 'C2', label: 'Measurement' }, maxCount: undefined }),
            makeProperty({ id: '4', label: 'has location', type: 'resource', _class: { id: 'C3', label: 'Location' } }),
        ],
    }),
    makeTemplate({
        id: 'R2',
        label: 'Measurement',
        isClosed: true,
        formattedLabel: '{P5} {P6}',
        targetClass: { _class: 'class', id: 'C2', label: 'Measurement' },
        properties: [
            makeProperty({ id: '5', label: 'value', type: 'number_literal', datatype: { _class: 'class', id: CLASSES.DECIMAL, label: 'Decimal' } }),
            makeProperty({ id: '6', label: 'unit', type: 'resource', _class: { id: 'C4', label: 'Unit' } }),
        ],
    }),
];

type WorkspaceDemoProps = {
    templates: Template[];
    isEditMode: boolean;
};

const WorkspaceDemo = ({ templates, isEditMode }: WorkspaceDemoProps) => (
    <EditorStoryProviders isEditMode={isEditMode}>
        <TemplateEditorProvider rootId={templates[0].id} initialTemplates={templates} graphResolution="manual">
            <div className="h-[720px]">
                <TemplateWorkspace />
            </div>
        </TemplateEditorProvider>
    </EditorStoryProviders>
);

const meta: Meta<typeof WorkspaceDemo> = {
    title: 'Templates/TemplateWorkspace',
    component: WorkspaceDemo,
    // the toolbar's Edit button (RequireAuthentication) reads the app router
    parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
};

export default meta;
type Story = StoryObj<typeof WorkspaceDemo>;

export const Editing: Story = {
    args: { templates: measurementTemplates, isEditMode: true },
};

export const ReadOnly: Story = {
    args: { templates: measurementTemplates, isEditMode: false },
};

export const EmptyTemplate: Story = {
    args: {
        templates: [{ ...measurementTemplates[0], properties: [] } as Template],
        isEditMode: true,
    },
};
