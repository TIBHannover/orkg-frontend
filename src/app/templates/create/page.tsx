import { redirect, RedirectType } from 'next/navigation';

import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

/** Templates are created in the editor (nothing is stored until Save); the former form URL, with its `?classID=`, leads there. */
const CreateTemplate = async ({ searchParams }: { searchParams: Promise<{ classID?: string | string[] }> }) => {
    const { classID } = await searchParams;
    const classId = Array.isArray(classID) ? classID[0] : classID;
    redirect(`${reverse(ROUTES.TEMPLATE_NEW)}${classId ? `?${new URLSearchParams({ classID: classId }).toString()}` : ''}`, RedirectType.replace);
};

export default CreateTemplate;
