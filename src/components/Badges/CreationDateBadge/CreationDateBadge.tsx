import { faCalendar } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip } from '@heroui/react';
import dayjs from 'dayjs';

type CreationDateBadgeProps = {
    date?: string | null;
};

const CreationDateBadge = ({ date }: CreationDateBadgeProps) => {
    if (!date) {
        return null;
    }

    return (
        <Chip color="default" className="mr-2 mb-2">
            <FontAwesomeIcon icon={faCalendar} /> {dayjs(date).format('DD MMMM YYYY')}
        </Chip>
    );
};

export default CreationDateBadge;
