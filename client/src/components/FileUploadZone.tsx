import React, { useRef, useState } from "react";
import { Upload, AlertCircle, CheckCircle2 } from "lucide-react";
import { FileTransferService } from "@/services/fileTransferService";
import { Button } from "@/components/ui/button";

interface FileUploadZoneProps {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
}

/**
 * Elegant drag-and-drop file upload zone component
 * Enforces 50 MB size limit and provides visual feedback
 */
export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  onFileSelected,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    setError(null);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const validateAndProcessFile = (file: File) => {
    setError(null);

    // Validate file size
    if (!FileTransferService.validateFileSize(file)) {
      const limit = FileTransferService.getFileSizeLimit();
      setError(`File size exceeds ${limit} MB limit`);
      return;
    }

    setSelectedFile(file);
    onFileSelected(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      validateAndProcessFile(files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      validateAndProcessFile(files[0]);
    }
  };

  const handleClick = () => {
    if (!disabled) {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        className={`relative rounded-2xl border-2 border-dashed transition-smooth cursor-pointer overflow-hidden
          ${
            disabled
              ? "opacity-50 cursor-not-allowed border-border bg-muted/20"
              : isDragging
                ? "border-primary bg-primary/5 scale-[1.01]"
                : "border-border hover:border-primary/50 bg-card/50 hover:bg-card/80"
          }
        `}
      >
        {/* Animated gradient background on drag */}
        {isDragging && (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-secondary/10 animate-gradient" />
        )}

        {/* Content */}
        <div className="relative px-6 py-12 sm:px-8 sm:py-16 flex flex-col items-center justify-center">
          {selectedFile && !error ? (
            <>
              {/* Success state */}
              <div className="mb-4 p-3 rounded-full bg-accent/10 glow-accent">
                <CheckCircle2 className="w-8 h-8 text-accent" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                File Ready
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {selectedFile.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {FileTransferService.formatFileSize(selectedFile.size)}
              </p>
            </>
          ) : error ? (
            <>
              {/* Error state */}
              <div className="mb-4 p-3 rounded-full bg-destructive/10 glow-destructive">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <h3 className="text-lg font-semibold text-destructive mb-2">
                Invalid File
              </h3>
              <p className="text-sm text-destructive/80 mb-4">{error}</p>
              <p className="text-xs text-muted-foreground">
                Max size: {FileTransferService.getFileSizeLimit()} MB
              </p>
            </>
          ) : (
            <>
              {/* Default state */}
              <div className="mb-4 p-3 rounded-full bg-primary/10 glow-primary">
                <Upload className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {isDragging ? "Drop your file here" : "Drag & drop your file"}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                or click to browse
              </p>
              <p className="text-xs text-muted-foreground">
                Max size: {FileTransferService.getFileSizeLimit()} MB
              </p>
            </>
          )}
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileInputChange}
        disabled={disabled}
        className="hidden"
        accept="*/*"
      />

      {/* Error message below */}
      {error && (
        <div className="mt-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20 flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-destructive">Error</p>
            <p className="text-xs text-destructive/80">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUploadZone;
