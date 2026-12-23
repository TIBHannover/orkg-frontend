import { Kbd } from '@heroui/react';
import { FC } from 'react';
import type { Step } from 'react-joyride';

import Tour from '@/components/Tour/Tour';

type HelpProps = {
    /** While the PDF viewer (and with it the steps' targets) is loaded. */
    run: boolean;
    /** Marks the tour as seen and stops it. */
    onStop: () => void;
};

const tourSteps: Step[] = [
    {
        target: '#save-annotations',
        placement: 'center',
        title: 'Welcome to the ORKG paper annotator',
        content: (
            <>
                <p>
                    The goal is to select the <strong>most important sentences</strong> within your paper. Afterwards you can annotate the sentence by
                    selecting the type.
                </p>
                <p>
                    The tool also offers the capability to <strong>extract survey tables</strong>, whose information is used to add papers to the
                    ORKG.
                </p>
                <p>Let&apos;s have a look at some of the features.</p>
            </>
        ),
    },
    {
        target: '#completion-bar',
        placement: 'bottom',
        title: 'Completion bar',
        content: (
            <>
                <p>
                    This is the completion bar, indicating your progress while annotating. This bar is there to help you understand when you have
                    sufficiently annotated your paper.
                </p>
                <p>The completion is only a suggestion, you can annotate less or more sentences than suggested. So in the end, it is up to you!</p>
            </>
        ),
    },
    {
        target: '#annotation-categories',
        placement: 'bottom',
        title: 'Annotation categories',
        content: (
            <>
                <p>Here, the five most important annotation types are listed. In total, there are 25 types you can use to annotate a sentence.</p>
                <p>
                    We recommend that you annotate a maximum of <strong>3 sentences</strong> for each of the recommended types. But again: this is a
                    suggestion, please annotate the types that are relevant according to your judgement.
                </p>
                <p>If you annotate one of the other 20 types, they will automatically appear at the bottom of this list.</p>
            </>
        ),
    },
    {
        target: '#annotation-tables',
        placement: 'bottom',
        title: 'Tables',
        content: (
            <>
                <p>
                    Here, you can extract the survey tables or general tables from the document. These tables contain structured information that can
                    be used to add papers to the ORKG.
                </p>
                <p>
                    To select a table area, hold the{' '}
                    <Kbd>
                        <Kbd.Abbr keyValue="option" />
                        <Kbd.Content>Option</Kbd.Content>
                    </Kbd>{' '}
                    (or{' '}
                    <Kbd>
                        <Kbd.Abbr keyValue="alt" />
                        <Kbd.Content>Alt</Kbd.Content>
                    </Kbd>
                    ) key, then click and drag over the desired region in the document.
                </p>
            </>
        ),
    },
    {
        target: '#save-annotations',
        placement: 'bottom',
        title: "That's it!",
        content: (
            <>
                <p>You made it to the end of the tour! Once you are done with annotating your paper, you can save the results here.</p>
                <p>
                    <em>
                        <strong>Tip:</strong> if you want to start the tour again, use the menu next to the save button.
                    </em>
                </p>
            </>
        ),
    },
];

/** The tour of the paper annotator: it shows itself on the first visit, the save menu reopens it. */
const Help: FC<HelpProps> = ({ run, onStop }) => <Tour steps={tourSteps} run={run} onStop={onStop} />;

export default Help;
