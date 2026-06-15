import React, { useState } from "react";
import { Copy, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RoomIdDisplayProps {
  roomId: string;
  onCopy?: () => void;
}

/**
 * Room ID display component with copy-to-clipboard functionality
 * Shows the unique room ID and provides an elegant copy button
 */
export const RoomIdDisplay: React.FC<RoomIdDisplayProps> = ({
  roomId,
  onCopy,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const shareLink = `${window.location.origin}?room=${roomId}`;
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      onCopy?.();

      // Reset copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("[RoomIdDisplay] Failed to copy:", error);
    }
  };

  return (
    <div className="w-full">
      <div className="card-elegant p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Room ID
            </p>
            <div className="flex items-center gap-3">
              <code className="text-2xl font-bold font-mono text-primary tracking-widest">
                {roomId}
              </code>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Share this link with the receiver to start the transfer
            </p>
          </div>

          <Button
            onClick={handleCopy}
            variant={copied ? "default" : "outline"}
            size="lg"
            className={`transition-smooth ${
              copied ? "bg-accent text-accent-foreground" : ""
            }`}
          >
            {copied ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 mr-2" />
                Copy Link
              </>
            )}
          </Button>
        </div>

        {/* Share link display */}
        <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border">
          <p className="text-xs font-mono text-muted-foreground break-all">
            {window.location.origin}?room={roomId}
          </p>
        </div>
      </div>
    </div>
  );
};

export default RoomIdDisplay;
