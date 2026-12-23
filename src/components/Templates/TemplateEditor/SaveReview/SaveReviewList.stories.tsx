import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import SaveReviewList from '@/components/Templates/TemplateEditor/SaveReview/SaveReviewList';

const meta: Meta<typeof SaveReviewList> = {
    title: 'Templates/TemplateEditor/SaveReviewList',
    component: SaveReviewList,
    decorators: [
        (Story) => (
            <div className="max-w-2xl rounded-lg border border-border bg-surface p-4">
                <Story />
            </div>
        ),
    ],
};

export default meta;
type Story = StoryObj<typeof SaveReviewList>;

export const UpdatedAndNew: Story = {
    args: {
        items: [
            {
                changes: {
                    id: 'R1',
                    label: 'Experiment',
                    isNew: false,
                    newEntities: [],
                    fields: [
                        { field: 'Name', from: 'Experiment setup', to: 'Experiment' },
                        { field: 'Strict template', from: 'No', to: 'Yes' },
                    ],
                    properties: [
                        {
                            kind: 'changed',
                            key: 'a',
                            label: 'has sample size',
                            changes: [
                                { field: 'Value type', from: 'String', to: 'Integer' },
                                { field: 'Cardinality', from: '[0..1]', to: '[1..1]' },
                                { field: 'Minimum value', from: null, to: '1' },
                            ],
                        },
                        {
                            kind: 'added',
                            key: 'b',
                            label: 'has method',
                            rangeLabel: 'Method',
                            rangeKind: 'C',
                            cardinality: '[1..*]',
                            validationRules: null,
                        },
                        {
                            kind: 'removed',
                            key: 'c',
                            label: 'has note',
                            rangeLabel: 'String',
                            rangeKind: 'L',
                            cardinality: '[0..*]',
                            validationRules: null,
                        },
                    ],
                    isReordered: true,
                    isEmpty: false,
                },
                warnings: ['The formatted label references {note}, which is not one of the template properties'],
            },
            {
                changes: {
                    id: 'tmp-1',
                    label: 'Method',
                    isNew: true,
                    newEntities: [
                        { id: 'tmp-class-1', kind: 'class', label: 'Method', description: '' },
                        { id: 'tmp-predicate-1', kind: 'predicate', label: 'has source', description: 'Where the method comes from' },
                    ],
                    fields: [
                        { field: 'Name', from: null, to: 'Method' },
                        { field: 'Target class', from: null, to: 'Method' },
                    ],
                    properties: [
                        {
                            kind: 'added',
                            key: 'd',
                            label: 'has description',
                            rangeLabel: 'String',
                            rangeKind: 'L',
                            cardinality: '[0..1]',
                            validationRules: null,
                        },
                        {
                            kind: 'added',
                            key: 'e',
                            label: 'has source',
                            rangeLabel: 'Resource',
                            rangeKind: 'R',
                            cardinality: '[0..*]',
                            validationRules: null,
                        },
                    ],
                    isReordered: false,
                    isEmpty: false,
                },
                warnings: [],
            },
        ],
    },
};

export const NothingStoredChanges: Story = {
    args: {
        items: [
            {
                changes: {
                    id: 'R1',
                    label: 'Experiment',
                    isNew: false,
                    newEntities: [],
                    fields: [],
                    properties: [],
                    isReordered: false,
                    isEmpty: true,
                },
                warnings: [],
            },
        ],
    },
};
