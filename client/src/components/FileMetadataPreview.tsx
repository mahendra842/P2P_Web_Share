import React from "react";
import { File, Calendar, HardDrive, FileType } from "lucide-react";
import { FileTransferService } from "@/services/fileTransferService";

interface FileMetadataPreviewProps {
  file: File;
  hash?: string;
}

/**
 * File metadata preview component
 * Displays detailed file information including name, size, type, and modification date
 */
export const FileMetadataPreview: React.FC<FileMetadataPreviewProps> = ({
  file,
  hash,
}) => {
  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getFileTypeIcon = (type: string) => {
    if (type.startsWith("image/")) return "🖼️";
    if (type.startsWith("video/")) return "🎬";
    if (type.startsWith("audio/")) return "🎵";
    if (type.includes("pdf")) return "📄";
    if (type.includes("zip") || type.includes("rar")) return "📦";
    return "📎";
  };

  return (
    <div className="card-elegant p-4 space-y-3">
      {/* File name and icon */}
      <div className="flex items-start gap-3">
        <div className="text-2xl">{getFileTypeIcon(file.type)}</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">
            {file.name}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {file.type || "Unknown type"}
          </p>
        </div>
      </div>

      {/* Metadata grid */}
      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border">
        {/* Size */}
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-primary flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Size</p>
            <p className="text-sm font-medium text-foreground truncate">
              {FileTransferService.formatFileSize(file.size)}
            </p>
          </div>
        </div>

        {/* Modified date */}
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-secondary flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Modified</p>
            <p className="text-sm font-medium text-foreground truncate">
              {formatDate(file.lastModified)}
            </p>
          </div>
        </div>
      </div>

      {/* Hash if available */}
      {hash && (
        <div className="pt-3 border-t border-border">
          <p className="text-xs text-muted-foreground mb-2">SHA-256 Hash</p>
          <code className="text-xs font-mono text-primary bg-muted/50 p-2 rounded block break-all">
            {hash}
          </code>
        </div>
      )}
    </div>
  );
};

export default FileMetadataPreview;
