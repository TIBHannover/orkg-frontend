import useSWR from 'swr';

import { classesUrl, getCountInstances } from '@/services/backend/classes';

const useCountInstances = (id: string | undefined) => {
    const {
        data: countInstances,
        isLoading,
        error,
    } = useSWR(id ? [id, classesUrl, 'getCountInstances'] : null, ([params]) => getCountInstances(params), {
        shouldRetryOnError: false, // a non-class id 404s; retrying it is wasted traffic, not a transient failure
    });

    return { countInstances: countInstances?.count ?? 0, isLoading, error };
};

export default useCountInstances;
