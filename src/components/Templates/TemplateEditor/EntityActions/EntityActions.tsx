import { faCheck, faClipboard, faExternalLinkAlt } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, ButtonGroup, buttonVariants, cn, Tooltip } from '@heroui/react';
import Link from 'next/link';
import { FC } from 'react';

import useCopyWithFeedback from '@/components/hooks/useCopyWithFeedback';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import { ENTITIES } from '@/constants/graphSettings';
import { getLinkByEntityType } from '@/utils';

type EntityActionsProps = {
    entity: EntityRef;
    size?: 'sm' | 'md';
    ariaLabel: string;
};

/** Copy-id and open-page buttons attached to the right of a picker showing a class. */
const EntityActions: FC<EntityActionsProps> = ({ entity, size = 'sm', ariaLabel }) => {
    const { isCopied, copy } = useCopyWithFeedback();

    return (
        <ButtonGroup variant="tertiary" size={size} aria-label={ariaLabel} className="shrink-0 [&>[data-slot='button']:first-child]:rounded-l-none">
            <Tooltip delay={0}>
                <Button isIconOnly aria-label="Copy ID to clipboard" onPress={() => copy(entity.id)} variant="tertiary">
                    <FontAwesomeIcon icon={isCopied ? faCheck : faClipboard} className={`size-3.5 ${isCopied ? 'text-success' : 'text-muted'}`} />
                </Button>
                <Tooltip.Content>{isCopied ? 'Copied!' : 'Copy ID to clipboard'}</Tooltip.Content>
            </Tooltip>
            <Tooltip delay={0}>
                <Link
                    href={getLinkByEntityType(entity._class || ENTITIES.CLASS, entity.id)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open class page"
                    data-slot="button"
                    className={cn(buttonVariants({ variant: 'tertiary', isIconOnly: true }))}
                >
                    <ButtonGroup.Separator />
                    <FontAwesomeIcon icon={faExternalLinkAlt} className="size-3.5 text-muted" />
                </Link>
                <Tooltip.Content>Open class page</Tooltip.Content>
            </Tooltip>
        </ButtonGroup>
    );
};

export default EntityActions;
