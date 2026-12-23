import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import EditorStoryProviders from '@/components/Templates/TemplateEditor/__stories__/EditorStoryProviders';
import ContributionTemplatesBox from '@/components/ViewPaper/ContributionTemplates/ContributionTemplatesBox';

type DemoProps = { isEditMode: boolean };

/** The sidebar box at the width of the paper sidebar. Suggested templates need the backend, so the story shows the heading; view mode shows nothing. */
const Demo = ({ isEditMode }: DemoProps) => (
    <EditorStoryProviders isEditMode={isEditMode}>
        <div className="w-[300px] p-4">
            <ContributionTemplatesBox
                contributionId="R44727"
                isEditMode={isEditMode}
                paperTitle="Estimating the basic reproduction number of COVID-19"
            />
        </div>
    </EditorStoryProviders>
);

const meta: Meta<typeof Demo> = {
    title: 'ViewPaper/ContributionTemplatesBox',
    component: Demo,
    parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
};

export default meta;

export const ViewMode: StoryObj<typeof Demo> = { args: { isEditMode: false } };

export const EditMode: StoryObj<typeof Demo> = { args: { isEditMode: true } };
