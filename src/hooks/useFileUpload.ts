import { useRef, useState, useCallback } from 'react';

type ReaderMode = 'dataURL' | 'text';

interface UseFileUploadOptions<T> {
    /** How to read the file — 'dataURL' for images, 'text' for CSV/JSON */
    mode: ReaderMode;
    /** Accepted file types for the hidden input (e.g. 'image/*', '.csv') */
    accept: string;
    /** Async callback that receives the file result string and the original File */
    onFileReady: (result: string, file: File) => Promise<T> | T;
}

interface UseFileUploadReturn {
    inputRef: React.RefObject<HTMLInputElement | null>;
    isProcessing: boolean;
    triggerUpload: () => void;
    inputProps: {
        type: 'file';
        accept: string;
        className: string;
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    };
}

/**
 * Composable hook for file upload with FileReader.
 * Eliminates duplicate image/CSV upload logic.
 */
export function useFileUpload<T = void>({
    mode,
    accept,
    onFileReady,
}: UseFileUploadOptions<T>): UseFileUploadReturn {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleChange = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (!file) return;

            setIsProcessing(true);

            const reader = new FileReader();
            reader.onload = async (event) => {
                const result = event.target?.result as string;
                try {
                    await onFileReady(result, file);
                } catch (error) {
                    console.error(`Failed to process file (${mode}):`, error);
                } finally {
                    setIsProcessing(false);
                    // Reset value so the same file can be re-uploaded
                    if (inputRef.current) inputRef.current.value = '';
                }
            };

            if (mode === 'dataURL') {
                reader.readAsDataURL(file);
            } else {
                reader.readAsText(file);
            }
        },
        [mode, onFileReady],
    );

    const triggerUpload = useCallback(() => {
        inputRef.current?.click();
    }, []);

    return {
        inputRef,
        isProcessing,
        triggerUpload,
        inputProps: {
            type: 'file' as const,
            accept,
            className: 'hidden',
            onChange: handleChange,
        },
    };
}
