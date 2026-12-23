import { Alert } from '@heroui/react';

const TestingEnvironmentBanner = () => (
    <Alert status="warning" role="alert" className="m-0 w-full shrink-0 items-center rounded-none border-0">
        <Alert.Indicator />
        <Alert.Content className="h-auto">
            <p className="m-0 text-sm">
                <strong>Testing environment.</strong> Data may be reset at any time and features may be unstable. Use{' '}
                <a href="https://orkg.org" className="underline">
                    orkg.org
                </a>{' '}
                for regular use.
            </p>
        </Alert.Content>
    </Alert>
);

export default TestingEnvironmentBanner;
