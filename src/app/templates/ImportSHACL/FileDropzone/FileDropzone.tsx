'use client';

import { faFile } from '@fortawesome/free-regular-svg-icons';
import { faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn, toast } from '@heroui/react';
import { FC } from 'react';
import { useDropzone } from 'react-dropzone';

import { SHACL_ACCEPT } from '@/components/Templates/Shacl/helpers/vocabulary';

type FileDropzoneProps = {
    isReading: boolean;
    onFile: (file: File) => void;
};

/** Where a SHACL file is dropped or picked; while it is read, it says so and takes no other file. */
const FileDropzone: FC<FileDropzoneProps> = ({ isReading, onFile }) => {
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop: ([file]: File[]) => {
            if (file) {
                onFile(file);
            }
        },
        onDropRejected: () => toast.danger('Drop one Turtle (.ttl), N3 (.n3) or N-Triples (.nt) file'),
        accept: SHACL_ACCEPT,
        multiple: false,
        disabled: isReading,
    });

    return (
        <div
            {...getRootProps()}
            className={cn(
                'mx-auto w-[300px] max-w-full rounded-2xl border-4 border-dashed border-border px-5 py-10 text-center font-medium text-muted outline-none transition-colors',
                !isReading && 'cursor-pointer hover:border-muted hover:text-foreground focus-visible:border-muted focus-visible:text-foreground',
                isDragActive && 'border-muted text-foreground',
            )}
        >
            <FontAwesomeIcon icon={isReading ? faSpinner : faFile} spin={isReading} className="mb-4 text-7xl" />
            <br />
            {isReading ? 'Reading the shapes and looking up their classes and properties…' : 'Drag and drop a Turtle file here, or click to pick one'}
            <input {...getInputProps()} />
        </div>
    );
};

export default FileDropzone;
