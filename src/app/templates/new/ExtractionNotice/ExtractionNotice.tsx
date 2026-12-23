import { FC, ReactNode } from 'react';

import TitleBar from '@/components/TitleBar/TitleBar';

type ExtractionNoticeProps = {
    children: ReactNode;
    actions: ReactNode;
};

/** The page an extraction shows instead of the canvas when it has nothing to edit: a message and the ways out. */
const ExtractionNotice: FC<ExtractionNoticeProps> = ({ children, actions }) => (
    // the editor routes drop the layout's top spacing (38px), which a page with a title bar needs back
    <div className="pt-[38px]">
        <TitleBar>Extract template</TitleBar>
        <div className="mx-auto max-w-container px-3">
            <div className="box flex flex-col gap-4 p-6">
                {children}
                <div className="flex flex-wrap gap-2">{actions}</div>
            </div>
        </div>
    </div>
);

export default ExtractionNotice;
