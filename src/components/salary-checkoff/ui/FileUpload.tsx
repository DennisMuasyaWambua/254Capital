import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, X, CheckCircle, Loader2 } from 'lucide-react';
interface FileUploadProps {
  label?: string;
  accept?: string;
  maxSizeMB?: number;
  multiple?: boolean;
  onFilesSelected: (files: File[]) => void;
  helperText?: string;
  isLoading?: boolean;
}
export function FileUpload({
  label,
  accept = '.pdf,.jpg,.jpeg,.png',
  maxSizeMB = 10, // matches the backend's MAX_UPLOAD_SIZE
  multiple = true,
  onFilesSelected,
  helperText,
  isLoading = false
}: FileUploadProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // `accept` only filters the file picker; drag-and-drop ignores it and
  // neither checks size. Enforce both here so a bad file is flagged on this
  // step instead of failing the whole submission later.
  const allowedExtensions = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.startsWith('.'));

  const addFiles = (incoming: File[]) => {
    const problems: string[] = [];
    const valid = incoming.filter((file) => {
      const dot = file.name.lastIndexOf('.');
      const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
      if (allowedExtensions.length > 0 && !allowedExtensions.includes(ext)) {
        const allowed = allowedExtensions.map((e) => e.slice(1).toUpperCase()).join(', ');
        problems.push(`${file.name}: only ${allowed} files are accepted.`);
        return false;
      }
      if (file.size === 0) {
        problems.push(`${file.name} is empty. Please choose it again.`);
        return false;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        problems.push(
          `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB; the maximum is ${maxSizeMB} MB.`
        );
        return false;
      }
      return true;
    });

    setRejected(problems);
    if (valid.length > 0) {
      const next = [...files, ...valid];
      setFiles(next);
      onFilesSelected(next);
    }
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(Array.from(e.target.files));
    }
    // Allow re-selecting the same file after fixing it
    e.target.value = '';
  };
  const removeFile = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index);
    setFiles(newFiles);
    onFilesSelected(newFiles);
  };
  return (
    <div className="w-full">
      {label &&
      <label className="block text-sm font-medium text-slate-700 mb-2">
          {label}
        </label>
      }

      <div
        className={`
          border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
          ${isDragging ? 'border-[#008080] bg-[#E0F2F2]/30' : 'border-slate-300 hover:border-[#008080] hover:bg-slate-50'}
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}>

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          multiple={multiple}
          accept={accept}
          onChange={handleFileSelect}
          disabled={isLoading} />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="p-3 bg-slate-100 rounded-full">
            {isLoading ? (
              <Loader2 className="h-6 w-6 text-[#008080] animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6 text-slate-500" />
            )}
          </div>
          <div className="text-sm text-slate-600">
            {isLoading ? (
              <span className="font-semibold text-[#008080]">Uploading...</span>
            ) : (
              <>
                <span className="font-semibold text-[#008080]">
                  Click to upload
                </span>{' '}
                or drag and drop
              </>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {accept.replace(/\./g, '').toUpperCase().replace(/,/g, ', ')} (Max{' '}
            {maxSizeMB}MB)
          </p>
        </div>
      </div>

      {helperText &&
      <p className="mt-2 text-xs text-slate-500">{helperText}</p>
      }

      {rejected.length > 0 &&
      <ul className="mt-2 space-y-1">
          {rejected.map((message, index) =>
        <li key={index} className="text-xs text-red-600">{message}</li>
        )}
        </ul>
      }

      {files.length > 0 &&
      <ul className="mt-4 space-y-2">
          {files.map((file, index) =>
        <li
          key={index}
          className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">

              <div className="flex items-center space-x-3 overflow-hidden">
                <FileText className="h-5 w-5 text-slate-400 flex-shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium text-slate-700 truncate">
                    {file.name}
                  </span>
                  <span className="text-xs text-slate-500">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                </div>
              </div>
              <button
            onClick={(e) => {
              e.stopPropagation();
              removeFile(index);
            }}
            className="p-1 hover:bg-slate-200 rounded-full text-slate-400 hover:text-red-500 transition-colors">

                <X className="h-4 w-4" />
              </button>
            </li>
        )}
        </ul>
      }
    </div>);

}