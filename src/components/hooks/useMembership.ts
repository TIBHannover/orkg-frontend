import useSWR from 'swr';

import useAuthentication from '@/components/hooks/useAuthentication';
import { getUserInformation, userUrl } from '@/services/backend/users';

const useMembership = () => {
    const { user } = useAuthentication();
    const { data: membership, isLoading } = useSWR(user ? [null, userUrl, 'getUserInformation'] : null, () => getUserInformation());

    return {
        organizationId: membership?.organizationId,
        observatoryId: membership?.observatoryId,
        displayName: membership?.displayName,
        isLoading,
    };
};

export default useMembership;
