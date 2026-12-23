import { Toast } from '@heroui/react';
import type { RenderOptions } from '@testing-library/react';
import { render as rtlRender } from '@testing-library/react';
import dayjs from 'dayjs';
import localeData from 'dayjs/plugin/localeData';
import relativeTime from 'dayjs/plugin/relativeTime';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { ComponentProps, PropsWithChildren, ReactElement } from 'react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { SWRConfig } from 'swr';

import theme from '@/assets/css/ThemeVariables';
import { HOME_TOUR_SEEN_KEY, PDF_ANNOTATION_TOUR_SEEN_KEY, TEMPLATE_EDITOR_TOUR_SEEN_KEY } from '@/constants/localStorageKeys';
import { RootStore } from '@/slices/types';
import { AppStore, setupStore } from '@/store';

dayjs.extend(relativeTime);
dayjs.extend(localeData);

// the guided tours never start by themselves in tests; a tour test unsets the key it needs
const seedToursAsSeen = () => {
    [HOME_TOUR_SEEN_KEY, PDF_ANNOTATION_TOUR_SEEN_KEY, TEMPLATE_EDITOR_TOUR_SEEN_KEY].forEach((key) => window.localStorage.setItem(key, 'true'));
};

type WrapperProps = {
    initialState?: Partial<RootStore>;
    store?: AppStore;
    nuqsOptions?: Omit<ComponentProps<typeof NuqsTestingAdapter>, 'children'>;
} & PropsWithChildren;

// Automatically create a store instance if no store was passed in
const Wrapper = ({ children, initialState = {}, store = setupStore(initialState), nuqsOptions }: WrapperProps) => {
    const { store: _store } = store;
    return (
        <NuqsTestingAdapter {...nuqsOptions}>
            <Provider store={_store}>
                <ThemeProvider theme={theme}>
                    <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
                        {children}
                        <Toast.Provider placement="top end" />
                    </SWRConfig>
                </ThemeProvider>
            </Provider>
        </NuqsTestingAdapter>
    );
};

// This type interface extends the default options for render from RTL, as well
// as allows the user to specify other things such as initialState, store.
interface ExtendedRenderOptions extends Omit<RenderOptions, 'queries'> {
    initialState?: Partial<RootStore>;
    store?: AppStore;
    nuqsOptions?: Omit<ComponentProps<typeof NuqsTestingAdapter>, 'children'>;
}

// wrap the components with the required providers
// redux part based on: https://redux.js.org/recipes/writing-tests#connected-components
const render = (ui: ReactElement, extendedRenderOptions: ExtendedRenderOptions = {}) => {
    const { initialState, store, nuqsOptions, ...renderOptions } = extendedRenderOptions;

    seedToursAsSeen();

    const rendered = rtlRender(ui, {
        wrapper: ({ children }: PropsWithChildren) => Wrapper({ children, store, initialState, nuqsOptions }),
        ...renderOptions,
    });

    // Return an object with the store and all of RTL's query functions
    return {
        store,
        ...rendered,
    };
};

// re-export everything
export * from '@testing-library/react';
// override render method
export { render, Wrapper };
