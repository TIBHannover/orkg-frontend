/**
 * Services file for the simcomp service
 * https://gitlab.com/TIBHannover/orkg/orkg-simcomp/
 */

import { env } from '@orkg/runtime-env';
import ky from 'ky';
import qs from 'qs';

export const simCompServiceUrl = env('NEXT_PUBLIC_SIMILARITY_SERVICE_URL');
const simCompServiceApi = ky.create({
    timeout: 1000 * 60 * 10, // 10 minutes
    prefixUrl: simCompServiceUrl,
});

/**
 * Get saved thing result
 *
 * @param {Object.string} thingKey Key
 * @param {Object.string} thingType Type (Available values : UNKNOWN, COMPARISON, DIAGRAM, VISUALIZATION, DRAFT_COMPARISON, LIST, REVIEW, QUALITY_REVIEW, PAPER_VERSION, ANY)
 */
export const getThing = ({ thingType, thingKey }) => {
    const params = qs.stringify(
        {
            thing_type: thingType,
            thing_key: thingKey,
        },
        {
            skipNulls: true,
        },
    );
    return simCompServiceApi
        .get(`thing/`, {
            searchParams: params,
        })
        .json()
        .then((response) => response.payload.thing);
};

/**
 * Create thing
 *
 * @param {Object} params
 * @param {string} [params.thingKey] Key
 * @param {string} [params.thingType] Type (Available values : UNKNOWN, COMPARISON, DIAGRAM, VISUALIZATION, DRAFT_COMPARISON, LIST, REVIEW, QUALITY_REVIEW, PAPER_VERSION, ANY)
 * @param {Object} [params.config]
 * @param {*} [params.data] The thing itself: any JSON value
 */
export const createThing = ({ thingType = 'UNKNOWN', thingKey = '', config = {}, data = {} }) =>
    simCompServiceApi
        .post('thing/', {
            json: {
                thing_type: thingType,
                thing_key: thingKey,
                config,
                data,
            },
        })
        .json();
