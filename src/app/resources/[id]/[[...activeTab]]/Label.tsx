import { faArrowRight, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button } from '@heroui/react';
import Link from 'next/link';
import React from 'react';

import EditableHeader from '@/components/EditableHeader';
import Tooltip from '@/components/FloatingUI/Tooltip';
import useMarkFeaturedUnlisted from '@/components/MarkFeaturedUnlisted/hooks/useMarkFeaturedUnlisted';
import MarkFeatured from '@/components/MarkFeaturedUnlisted/MarkFeatured/MarkFeatured';
import MarkUnlisted from '@/components/MarkFeaturedUnlisted/MarkUnlisted/MarkUnlisted';
import useDeleteResource from '@/components/Resource/hooks/useDeleteResource';
import useIsEditMode from '@/components/Utils/hooks/useIsEditMode';
import CONTENT_TYPES from '@/constants/contentTypes';
import { ENTITIES } from '@/constants/graphSettings';
import { ContentTypeEditRestriction } from '@/helpers/contentTypeEditing';
import { Resource } from '@/services/backend/types';

type LabelProps = {
    id: string;
    resource: Resource;
    mutate: () => void;
    isDeletionAllowed: boolean;
    isShared: boolean;
    isSharedStatusLoading: boolean;
    editRestriction?: ContentTypeEditRestriction;
};

const Label = ({ id, resource, isShared, isSharedStatusLoading, mutate, isDeletionAllowed, editRestriction }: LabelProps) => {
    const { isEditMode } = useIsEditMode();
    const { deleteResource } = useDeleteResource({ resourceId: id, redirect: true });
    const { isFeatured, isUnlisted, handleChangeStatus } = useMarkFeaturedUnlisted({
        resourceId: id,
        unlisted: resource?.unlisted ?? false,
        featured: resource?.featured ?? false,
    });

    const preventDeletionTooltipText = isShared
        ? 'This resource is used in statements so it cannot be deleted'
        : "You cannot delete this resource because you are not the creator and you don't have the curator role";

    const heading = (
        <h2 className="text-2xl font-semibold mb-0 flex flex-wrap items-center gap-2 break-words">
            <span className="break-words">
                {resource?.label || (
                    <i>
                        <small>No label</small>
                    </i>
                )}
            </span>
            {!isEditMode && resource?.classes?.some((c) => CONTENT_TYPES.includes(c)) && (
                <span className="inline-flex items-center gap-1">
                    <MarkFeatured size="xs" featured={isFeatured} handleChangeStatus={handleChangeStatus} />
                    <MarkUnlisted size="xs" unlisted={isUnlisted} handleChangeStatus={handleChangeStatus} />
                </span>
            )}
            {isEditMode && editRestriction && (
                <span className="text-sm font-normal text-muted">
                    {editRestriction.href ? (
                        <>
                            Editable on the{' '}
                            <Link href={editRestriction.href} className="text-secondary underline inline-flex items-center gap-1">
                                {editRestriction.typeLabel} page
                                <FontAwesomeIcon icon={faArrowRight} />
                            </Link>
                        </>
                    ) : (
                        <>Managed by the content type it belongs to</>
                    )}
                </span>
            )}
        </h2>
    );

    return (
        <div className="mb-6">
            {!isEditMode ? (
                heading
            ) : (
                <div className="flex flex-col gap-3">
                    {editRestriction ? (
                        heading
                    ) : (
                        <EditableHeader id={id} value={resource?.label ?? ''} onChange={() => mutate()} entityType={ENTITIES.RESOURCE} />
                    )}
                    <div className="flex justify-end">
                        <Tooltip content={preventDeletionTooltipText} disabled={isDeletionAllowed ?? false}>
                            <span>
                                <Button
                                    variant="danger"
                                    size="sm"
                                    onPress={deleteResource}
                                    isPending={isSharedStatusLoading}
                                    isDisabled={!isDeletionAllowed}
                                >
                                    <FontAwesomeIcon icon={faTrash} /> Delete resource
                                </Button>
                            </span>
                        </Tooltip>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Label;
