import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, buttonVariants, cn, Tooltip } from '@heroui/react';
import Link from 'next/link';
import { FC } from 'react';

export const INSPECTOR_ACTION_CLASSES = '!h-7 !w-7 !min-w-7';

type InspectorActionProps = {
    /** Spoken name of the button, also its tooltip. */
    label: string;
    icon: IconDefinition;
    isDisabled?: boolean;
    isDestructive?: boolean;
} & (
    | { onPress: () => void; href?: undefined }
    | { /** Opened in a new tab: the editor is never left by an action. */ href: string; onPress?: undefined }
);

/** An icon button of the inspector header, named by its tooltip. */
const InspectorAction: FC<InspectorActionProps> = ({ label, icon, onPress, href, isDisabled, isDestructive = false }) => (
    <Tooltip delay={300}>
        {href ? (
            <Link
                href={href}
                target="_blank"
                aria-label={label}
                className={cn(buttonVariants({ variant: 'tertiary', size: 'sm', isIconOnly: true }), INSPECTOR_ACTION_CLASSES)}
            >
                <FontAwesomeIcon icon={icon} />
            </Link>
        ) : (
            <Button
                isIconOnly
                size="sm"
                variant="tertiary"
                aria-label={label}
                onPress={onPress}
                isDisabled={isDisabled}
                className={`${INSPECTOR_ACTION_CLASSES} ${isDestructive ? 'text-danger' : ''}`}
            >
                <FontAwesomeIcon icon={icon} />
            </Button>
        )}
        <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
);

export default InspectorAction;
