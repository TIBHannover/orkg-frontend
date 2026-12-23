'use client';

import { faQuestion } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCookies } from 'next-client-cookies';
import { useEffect, useState } from 'react';
import type { Step } from 'react-joyride';

import useAuthentication from '@/components/hooks/useAuthentication';
import Tour from '@/components/Tour/Tour';
import useFirstVisitTour from '@/components/Tour/useFirstVisitTour/useFirstVisitTour';
import { HOME_TOUR_SEEN_KEY } from '@/constants/localStorageKeys';

const TOUR_STEPS: Step[] = [
    {
        target: '#about',
        placement: 'bottom',
        title: 'About',
        content: (
            <>
                The ORKG is a platform for semantic scholarly knowledge. We aim to save researchers from drowning in a flood of publications by making
                research contributions machine-actionable and providing assistance in finding and comparing relevant literature.
            </>
        ),
    },
    {
        target: '#tour-views',
        placement: 'bottom',
        title: 'Papers',
        content: (
            <>
                In the ORKG, you can create a machine-actionable description of any research paper. This can then be connected and compared to other
                papers or it can be used as an input for your own software. A list of papers that are already described is under{' '}
                <strong>View/Papers</strong>.
            </>
        ),
    },
    {
        target: '#tour-views',
        placement: 'bottom',
        title: 'Comparisons',
        content: (
            <>
                ORKG&apos;s core content are comparisons &ndash; state-of-the-art overviews of different papers, shown as a table. Depending on the
                field they compare numerical values, show agreement and disagreement on a hypothesis, or highlight trends in current research. A list
                of all comparisons is under <strong>View/Comparisons</strong>.
            </>
        ),
    },
    {
        target: '#tour-search-bar',
        placement: 'bottom',
        title: 'Search',
        content: <>To find content related to your topic, you can use our search bar.</>,
    },
    {
        target: '#sign-in',
        placement: 'bottom',
        title: 'Sign in',
        content: <>Create an account and sign in to add new papers. If you are already signed in, move to the next step.</>,
    },
    {
        target: '#tour-add-paper',
        placement: 'bottom',
        title: 'Add Paper',
        content: <>Click on Add new to enter a paper or create a comparison.</>,
    },
    {
        target: '#research-field-cards',
        placement: 'top',
        title: 'Research fields',
        content: <>To find content related to your topic, you can explore research fields.</>,
    },
    {
        target: '#tour-research-field-bar',
        placement: 'bottom',
        title: 'Search by field',
        content: <>You can also select the research field from the dropdown.</>,
    },
    {
        target: '#helpIcon',
        placement: 'top',
        title: "That's it!",
        content: (
            <>
                You made it to the end of the tour! <strong>Tip:</strong> if you want to start the tour again, click the <strong>?</strong> button on
                the bottom right of the screen.
            </>
        ),
    },
];

const isTargetShown = (step: Step) => typeof step.target !== 'string' || document.querySelector(step.target) !== null;

/** The tour of the home page: it shows itself on a visitor's first visit, the "?" button reopens it. */
const HelpTour = () => {
    const cookies = useCookies();
    const tour = useFirstVisitTour(HOME_TOUR_SEEN_KEY, () => cookies.get('isHiddenHomeTour') === 'true');
    const { status } = useAuthentication();

    // Steps whose target the page does not show are left out ("Sign in" while signed in). The page is read
    // after the commit that settles the session: "Sign in" only renders once the session is known to be
    // absent, so reading at mount drops that step for every signed-out visitor. Until then there are no
    // steps and the tour waits (see `Tour`).
    const [steps, setSteps] = useState<Step[]>([]);
    useEffect(() => {
        if (status !== 'loading') {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- the targets exist only after the commit
            setSteps(TOUR_STEPS.filter(isTargetShown));
        }
    }, [status]);

    return (
        <>
            <Tour steps={steps} run={tour.run} onStop={tour.stop} />
            <div className="fixed bottom-6 right-6 z-[9998] p-0 text-secondary" id="helpIcon">
                <div className="px-4 py-1">
                    <button
                        type="button"
                        onClick={tour.start}
                        className="inline-flex size-[52px] cursor-pointer items-center justify-center rounded-full border-none bg-accent p-3 text-lg font-bold text-white shadow-[0_0_4px_rgba(0,0,0,0.14),0_4px_8px_rgba(0,0,0,0.28)] outline-none transition-transform hover:scale-110 active:scale-95"
                        aria-label="Start help tour"
                    >
                        <FontAwesomeIcon icon={faQuestion} />
                    </button>
                </div>
            </div>
        </>
    );
};

export default HelpTour;
