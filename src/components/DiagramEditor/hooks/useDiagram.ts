import { useMemo } from 'react';
import useSWR from 'swr';

import { normalizeDiagram } from '@/components/DiagramEditor/helpers/diagramStorage';
import THING_TYPES from '@/constants/thingTypes';
import { getResource, resourcesUrl } from '@/services/backend/resources';
import { getThing, simCompServiceUrl } from '@/services/simcomp';

/**
 * Loads a published diagram: the resource that names it and the diagram stored under the
 * resource's id. Nothing is fetched without an id (a new diagram).
 */
const useDiagram = (id?: string) => {
    const {
        data: resource,
        isLoading: isLoadingResource,
        error: resourceError,
    } = useSWR(id ? [id, resourcesUrl, 'getResource'] : null, ([params]) => getResource(params), { shouldRetryOnError: false });

    const {
        data: thing,
        isLoading: isLoadingThing,
        error: thingError,
    } = useSWR(id ? [{ thingType: THING_TYPES.DIAGRAM, thingKey: id }, simCompServiceUrl, 'getThing'] : null, ([params]) => getThing(params), {
        shouldRetryOnError: false,
    });

    // the cache keeps what the service returned; a diagram saved by an older editor is brought up to date here
    const diagram = useMemo(() => (thing ? normalizeDiagram(thing.data) : undefined), [thing]);

    return { resource, diagram, isLoading: isLoadingResource || isLoadingThing, error: resourceError ?? thingError };
};

export default useDiagram;
