import React, { useMemo } from "react";
import {
  Activity,
  Zap,
  Clock,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { FileTransferService } from "@/services/fileTransferService";
import { Progress } from "@/components/ui/progress";

export type TransferStatus =
  | "idle"
  | "connecting"
  | "transferring"
  | "verifying"
  | "completed"
  | "failed"
  | "corrupted";

interface TransferDashboardProps {
  status: TransferStatus;
  progress: number; // 0-100
  fileName: string;
  fileSize: number;
  transferredSize: number;
  transferSpeed: number; // bytes per second
  connectionStatus: string;
  errorMessage?: string;
  onRetry?: () => void;
}

/**
 * Real-time transfer dashboard component
 * Displays connection status, progress, speed, and remaining time
 */
export const TransferDashboard: React.FC<TransferDashboardProps> = ({
  status,
  progress,
  fileName,
  fileSize,
  transferredSize,
  transferSpeed,
  connectionStatus,
  errorMessage,
  onRetry,
}) => {
  const remainingSize = fileSize - transferredSize;
  const remainingTime = useMemo(
    () =>
      FileTransferService.calculateRemainingTime(remainingSize, transferSpeed),
    [remainingSize, transferSpeed]
  );

  const statusConfig: Record<
    TransferStatus,
    {
      icon: React.ComponentType<{ className?: string }>;
      label: string;
      color: string;
      bgColor: string;
      borderColor: string;
      animate?: boolean;
    }
  > = {
    idle: {
      icon: Activity,
      label: "Ready",
      color: "text-muted-foreground",
      bgColor: "bg-muted/20",
      borderColor: "border-muted/30",
    },
    connecting: {
      icon: Loader2,
      label: "Connecting...",
      color: "text-primary",
      bgColor: "bg-primary/10",
      borderColor: "border-primary/30",
      animate: true,
    },
    transferring: {
      icon: Zap,
      label: "Transferring",
      color: "text-primary",
      bgColor: "bg-primary/10",
      borderColor: "border-primary/30",
    },
    verifying: {
      icon: Activity,
      label: "Verifying...",
      color: "text-secondary",
      bgColor: "bg-secondary/10",
      borderColor: "border-secondary/30",
      animate: true,
    },
    completed: {
      icon: CheckCircle2,
      label: "Completed",
      color: "text-accent",
      bgColor: "bg-accent/10",
      borderColor: "border-accent/30",
    },
    failed: {
      icon: AlertCircle,
      label: "Failed",
      color: "text-destructive",
      bgColor: "bg-destructive/10",
      borderColor: "border-destructive/30",
    },
    corrupted: {
      icon: AlertCircle,
      label: "Corrupted",
      color: "text-destructive",
      bgColor: "bg-destructive/10",
      borderColor: "border-destructive/30",
    },
  };

  const config = statusConfig[status];
  const StatusIcon = config.icon;

  return (
    <div className="w-full space-y-6">
      {/* Status Header */}
      <div
        className={`card-elegant p-6 border ${config.borderColor} ${config.bgColor}`}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className={`p-2 rounded-lg ${config.bgColor}`}>
          <StatusIcon
            className={`w-5 h-5 ${config.color} ${config.animate === true ? "animate-spin" : ""}`}
          />
          </div>
          <div>
            <p className={`text-sm font-medium ${config.color}`}>
              {config.label}
            </p>
            <p className="text-xs text-muted-foreground">{connectionStatus}</p>
          </div>
        </div>

        {/* File Info */}
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground truncate">
            {fileName}
          </p>
          <p className="text-xs text-muted-foreground">
            {FileTransferService.formatFileSize(fileSize)}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      {(status === "transferring" || status === "verifying") && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Progress</p>
            <p className="text-sm font-bold text-primary">{progress}%</p>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Speed */}
        <div className="card-elegant p-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4 text-primary" />
            <p className="text-xs font-medium text-muted-foreground">Speed</p>
          </div>
          <p className="text-lg font-bold text-foreground">
            {FileTransferService.formatTransferSpeed(transferSpeed)}
          </p>
        </div>

        {/* Transferred */}
        <div className="card-elegant p-4">
          <div className="flex items-center gap-2 mb-2">
            <HardDrive className="w-4 h-4 text-secondary" />
            <p className="text-xs font-medium text-muted-foreground">
              Transferred
            </p>
          </div>
          <p className="text-lg font-bold text-foreground">
            {FileTransferService.formatFileSize(transferredSize)}
          </p>
        </div>

        {/* Remaining */}
        <div className="card-elegant p-4">
          <div className="flex items-center gap-2 mb-2">
            <HardDrive className="w-4 h-4" style={{ color: "rgb(245, 158, 11)" }} />
            <p className="text-xs font-medium text-muted-foreground">
              Remaining
            </p>
          </div>
          <p className="text-lg font-bold text-foreground">
            {FileTransferService.formatFileSize(remainingSize)}
          </p>
        </div>

        {/* ETA */}
        <div className="card-elegant p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-accent" />
            <p className="text-xs font-medium text-muted-foreground">ETA</p>
          </div>
          <p className="text-lg font-bold text-foreground">{remainingTime}</p>
        </div>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="card-elegant p-4 border border-destructive/30 bg-destructive/10">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">Error</p>
              <p className="text-xs text-destructive/80 mt-1">{errorMessage}</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="text-xs font-medium text-destructive hover:text-destructive/80 mt-2 underline transition-smooth"
                >
                  Try Again
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verification Status */}
      {status === "completed" && (
        <div className="card-elegant p-4 border border-accent/30 bg-accent/10">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-accent">
                File Verified Successfully
              </p>
              <p className="text-xs text-accent/80 mt-1">
                SHA-256 hash matches. File integrity confirmed.
              </p>
            </div>
          </div>
        </div>
      )}

      {status === "corrupted" && (
        <div className="card-elegant p-4 border border-destructive/30 bg-destructive/10">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-destructive">
                File Corrupted
              </p>
              <p className="text-xs text-destructive/80 mt-1">
                SHA-256 hash mismatch. File integrity check failed. Please retry
                the transfer.
              </p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="text-xs font-medium text-destructive hover:text-destructive/80 mt-2 underline transition-smooth"
                >
                  Retry Transfer
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransferDashboard;
