'use client';

import { FC } from 'react';
import { ACTIONS, EVENTS, Joyride, type Step } from 'react-joyride';

import TourTooltip from '@/components/Tour/TourTooltip/TourTooltip';

type TourProps = {
    steps: Step[];
    /**
     * While the tour runs. Flip it to `true` only once the steps' targets exist: Joyride starts
     * the tour when `run` turns true, so a tour mounted with `run` and no steps never starts.
     */
    run: boolean;
    /** Called when the tour ends, is skipped or is dismissed. */
    onStop: () => void;
};

// the site header is fixed and 73px tall: with Joyride's default (20) a target is scrolled underneath it
const SCROLL_OFFSET_BELOW_SITE_HEADER = 93;

/** The shared look of the guided tours: an ORKG-styled tooltip over a dark overlay. Escape or a click on the overlay leaves the tour. */
const Tour: FC<TourProps> = ({ steps, run, onStop }) => (
    <Joyride
        steps={steps}
        run={run && steps.length > 0}
        continuous
        scrollToFirstStep
        onEvent={(data, controls) => {
            // Escape and an overlay click only close the current step, after which a continuous tour shows the next one: end the tour instead
            if (data.action === ACTIONS.CLOSE) {
                controls.skip();
            }
            if (data.type === EVENTS.TOUR_END) {
                onStop();
            }
        }}
        options={{
            // above the site header (z-1000), below the app's modals
            zIndex: 1030,
            // the brand red, as a hex: Joyride computes a translucent stroke from it
            primaryColor: '#c61d1d',
            overlayColor: 'rgba(15, 18, 26, 0.72)',
            spotlightPadding: 6,
            spotlightRadius: 10,
            scrollOffset: SCROLL_OFFSET_BELOW_SITE_HEADER,
            skipBeacon: true,
            buttons: ['back', 'skip', 'primary'],
            overlayClickAction: 'close',
            dismissKeyAction: 'close',
        }}
        tooltipComponent={TourTooltip}
    />
);

export default Tour;
