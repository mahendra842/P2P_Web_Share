import React, { useEffect, useState, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { Loader2, AlertCircle, CheckCircle2, RefreshCw, Send, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FileUploadZone from "@/components/FileUploadZone";
import RoomIdDisplay from "@/components/RoomIdDisplay";
import TransferDashboard, { TransferStatus } from "@/components/TransferDashboard";
import FileMetadataPreview from "@/components/FileMetadataPreview";
import { FileTransferService } from "@/services/fileTransferService";
import { SocketManager, WebRTCPeerConnection } from "@/services/webrtcService";

export default function Home() {
  const [, setLocation] = useLocation();

  // Determine if this is a receiver joining via URL
  const [isReceiver, setIsReceiver] = useState(false);
  const [receiverRoomId, setReceiverRoomId] = useState<string | null>(null);

  // Room and connection state
  const [roomId, setRoomId] = useState<string | null>(null);
  const [manualRoomInput, setManualRoomInput] = useState("");
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [socketManager] = useState(() => new SocketManager());
  const [peerConnection, setPeerConnection] = useState<WebRTCPeerConnection | null>(null);

  // File and transfer state (sender)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [transferStatus, setTransferStatus] = useState<TransferStatus>("idle");
  const [transferProgress, setTransferProgress] = useState(0);
  const [transferredSize, setTransferredSize] = useState(0);
  const [transferSpeed, setTransferSpeed] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Receiver state
  const [receivedChunks, setReceivedChunks] = useState<Map<number, ArrayBuffer>>(new Map());
  const [totalChunks, setTotalChunks] = useState(0);
  const [receiverFileHash, setReceiverFileHash] = useState<string | null>(null);
  const [expectedFileHash, setExpectedFileHash] = useState<string | null>(null);
  const [receivedFileName, setReceivedFileName] = useState<string | null>(null);
  const [receivedFileSize, setReceivedFileSize] = useState(0);

  // Transfer timing with useRef for accurate tracking
  const transferStartTimeRef = useRef<number | null>(null);
  const lastUpdateTimeRef = useRef<number>(Date.now());
  const lastTransferredSizeRef = useRef<number>(0);

  /**
   * Initialize Socket.io connection on mount
   */
  useEffect(() => {
    const initSocket = async () => {
      try {
        await socketManager.connect();
        setConnectionStatus("Connected to signaling server");

        // Check if joining an existing room from URL
        const params = new URLSearchParams(window.location.search);
        const roomParam = params.get("room");
        if (roomParam) {
          setIsReceiver(true);
          setReceiverRoomId(roomParam);
          setManualRoomInput(roomParam);
          // Auto-join if coming from shared link
          setTimeout(() => joinRoom(roomParam), 500);
        }
      } catch (error) {
        console.error("[Home] Failed to connect:", error);
        setConnectionStatus("Failed to connect to signaling server");
        setErrorMessage("Connection failed. Please refresh the page.");
      }
    };

    initSocket();

    return () => {
      socketManager.disconnect();
      peerConnection?.close();
    };
  }, []);

  /**
   * Create a new room (sender side)
   */
  const createRoom = async () => {
    if (!selectedFile) return;

    setIsCreatingRoom(true);
    setErrorMessage(null);

    try {
      // Generate file hash
      const hash = await FileTransferService.generateFileHash(selectedFile);
      setFileHash(hash);

      // Connect to signaling server and create room
      const socket = socketManager.getSocket();
      if (!socket) {
        throw new Error("Socket not connected");
      }

      socket.emit("create-room", (newRoomId: string) => {
        setRoomId(newRoomId);
        setTransferStatus("connecting");
        setConnectionStatus("Room created. Waiting for receiver...");

        // Initialize peer connection as sender
        const peer = new WebRTCPeerConnection(socket, newRoomId);
        setPeerConnection(peer);

        // Monitor connection state
        peer.onConnectionStateChange((state) => {
          console.log("[Home] Connection state:", state);
          if (state === "connected") {
            setConnectionStatus("Connected to peer");
            setTransferStatus("transferring");
            startTransfer(peer);
          } else if (state === "failed" || state === "disconnected") {
            setConnectionStatus("Connection failed");
            setTransferStatus("failed");
            setErrorMessage("Connection lost. Please try again.");
          }
        });

        // Initiate WebRTC offer
        peer.initiateSender().catch((error) => {
          console.error("[Home] Failed to initiate sender:", error);
          setTransferStatus("failed");
          setErrorMessage("Failed to establish connection");
        });
      });
    } catch (error) {
      console.error("[Home] Error creating room:", error);
      setTransferStatus("failed");
      setErrorMessage(error instanceof Error ? error.message : "Failed to create room");
    } finally {
      setIsCreatingRoom(false);
    }
  };

  /**
   * Join an existing room (receiver side)
   */
  const joinRoom = (roomIdToJoin: string) => {
    setErrorMessage(null);
    setIsJoiningRoom(true);

    try {
      const socket = socketManager.getSocket();
      if (!socket) {
        throw new Error("Socket not connected");
      }

      setTransferStatus("connecting");
      setConnectionStatus("Joining room...");

      socket.emit(
        "join-room",
        roomIdToJoin,
        (
          success: boolean,
          message: string,
          peers?: string[]
        ) => {
          setIsJoiningRoom(false);

          if (!success) {
            setTransferStatus("failed");
            setErrorMessage(message);
            return;
          }

          setRoomId(roomIdToJoin);
          setIsReceiver(true);
          setConnectionStatus("Joined room. Waiting for sender...");

          // Initialize peer connection as receiver
          const peer = new WebRTCPeerConnection(socket, roomIdToJoin);
          setPeerConnection(peer);

          // Setup data channel handler for receiver
          peer.onDataChannelReady((dataChannel) => {
            console.log("[Home] Data channel ready on receiver");
            setupReceiverDataChannel(dataChannel);
          });

          // Monitor connection state
          peer.onConnectionStateChange((state) => {
            console.log("[Home] Receiver connection state:", state);
            if (state === "connected") {
              setConnectionStatus("Connected to sender");
            } else if (state === "failed" || state === "disconnected") {
              setConnectionStatus("Connection failed");
              setTransferStatus("failed");
              setErrorMessage("Connection lost. Please try again.");
            }
          });
        }
      );
    } catch (error) {
      console.error("[Home] Error joining room:", error);
      setIsJoiningRoom(false);
      setTransferStatus("failed");
      setErrorMessage(error instanceof Error ? error.message : "Failed to join room");
    }
  };

  /**
   * Setup data channel for receiver
   */
  const setupReceiverDataChannel = (dataChannel: RTCDataChannel) => {
    dataChannel.binaryType = "arraybuffer";
    transferStartTimeRef.current = Date.now();
    lastUpdateTimeRef.current = Date.now();
    lastTransferredSizeRef.current = 0;
    setTransferStatus("transferring");

    dataChannel.onmessage = (event) => {
      const data = event.data as ArrayBuffer;

      if (!(data instanceof ArrayBuffer)) return;

      // Check if this is a metadata message (first byte = 255)
      const uint8View = new Uint8Array(data);
      if (uint8View[0] === 255) {
        try {
          const metadataStr = new TextDecoder().decode(data.slice(1));
          const metadata = JSON.parse(metadataStr);
          if (metadata.type === "metadata") {
            setReceivedFileName(metadata.fileName);
            setReceivedFileSize(metadata.fileSize);
            setExpectedFileHash(metadata.fileHash);
            console.log("[Home] Metadata received:", metadata);
            return;
          }
        } catch (error) {
          console.error("[Home] Failed to parse metadata:", error);
        }
      }

      // Handle binary chunk data
      const arrayBuffer = data;
      const view = new DataView(arrayBuffer);
      const chunkId = view.getUint32(0, true);
      const total = view.getUint32(4, true);
      const hashBytes = new Uint8Array(arrayBuffer, 8, 64);
      const hashStr = Array.from(hashBytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      const chunkData = arrayBuffer.slice(72);

      // Verify chunk hash
      const calculatedHash = FileTransferService.generateChunkHash(chunkData);
      if (calculatedHash !== hashStr) {
        console.error(`[Home] Chunk ${chunkId} hash mismatch`);
        setErrorMessage("Chunk integrity check failed");
        setTransferStatus("failed");
        return;
      }

      // Store chunk
      setReceivedChunks((prev) => {
        const newChunks = new Map(prev);
        newChunks.set(chunkId, chunkData);

        setTotalChunks(total);
        setTransferredSize((prevSize) => {
          const newSize = prevSize + chunkData.byteLength;

          // Calculate progress
          const progress = Math.round(((chunkId + 1) / total) * 100);
          setTransferProgress(progress);

          // Update transfer speed with accurate timing
          const now = Date.now();
          const timeDiff = (now - lastUpdateTimeRef.current) / 1000;
          if (timeDiff > 0.5) {
            const sizeDiff = newSize - lastTransferredSizeRef.current;
            const speed = sizeDiff / timeDiff;
            setTransferSpeed(speed);
            lastUpdateTimeRef.current = now;
            lastTransferredSizeRef.current = newSize;
          }

          return newSize;
        });

        // Check if all chunks received
        if (newChunks.size === total) {
          completeReceiverTransfer(newChunks, total);
        }

        return newChunks;
      });
    };

    dataChannel.onerror = (error) => {
      console.error("[Home] Data channel error:", error);
      setTransferStatus("failed");
      setErrorMessage("Data channel error occurred");
    };

    dataChannel.onclose = () => {
      console.log("[Home] Data channel closed");
    };
  };

  /**
   * Start file transfer (sender side)
   */
  const startTransfer = async (peer: WebRTCPeerConnection) => {
    if (!selectedFile || !fileHash) return;

    transferStartTimeRef.current = Date.now();
    lastUpdateTimeRef.current = Date.now();
    lastTransferredSizeRef.current = 0;
    setTransferProgress(0);
    setTransferredSize(0);

    try {
      // Wait for data channel to be ready
      let attempts = 0;
      while (!peer.isDataChannelReady() && attempts < 50) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        attempts++;
      }

      if (!peer.isDataChannelReady()) {
        throw new Error("Data channel failed to open");
      }

      // Send file metadata first (name, size, type, hash)
      const metadataMessage = JSON.stringify({
        type: "metadata",
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
        fileType: selectedFile.type,
        fileHash: fileHash,
      });
      const metadataUint8 = new TextEncoder().encode(metadataMessage);
      const metadataBuffer = new ArrayBuffer(1 + metadataUint8.length);
      const metadataView = new Uint8Array(metadataBuffer);
      metadataView[0] = 255; // Metadata marker
      metadataView.set(metadataUint8, 1);
      peer.sendData(metadataBuffer);
      console.log("[Home] Metadata sent to receiver");

      // Small delay to ensure metadata is processed
      await new Promise((resolve) => setTimeout(resolve, 200));

      let totalBytesSent = 0;

      for await (const chunk of FileTransferService.readFileInChunks(
        selectedFile
      )) {
        // Wait for data channel to be ready
        if (!peer.isDataChannelReady()) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        // Create message: [chunkId(4)] [total(4)] [hash(64)] [data]
      const hashBytes = new Uint8Array(64);
      const hashStr = chunk.hash;
      for (let i = 0; i < 32; i++) {
        hashBytes[i] = parseInt(hashStr.substring(i * 2, i * 2 + 2), 16);
      }

        const message = new ArrayBuffer(72 + chunk.data.byteLength);
        const view = new DataView(message);
        view.setUint32(0, chunk.id, true);
        view.setUint32(4, chunk.total, true);

        const hashView = new Uint8Array(message, 8, 64);
        hashView.set(hashBytes);

        const dataView = new Uint8Array(message, 72);
        const chunkDataView = new Uint8Array(chunk.data);
        dataView.set(chunkDataView);

        // Send chunk
        const sent = peer.sendData(message);
        if (!sent) {
          throw new Error("Failed to send chunk");
        }

        totalBytesSent += chunk.data.byteLength;
        setTransferredSize(totalBytesSent);

        // Update progress
        const progress = Math.round(((chunk.id + 1) / chunk.total) * 100);
        setTransferProgress(progress);

        // Update transfer speed with accurate timing
        const now = Date.now();
        const timeDiff = (now - lastUpdateTimeRef.current) / 1000;
        if (timeDiff > 0.5) {
          const speed = (totalBytesSent - lastTransferredSizeRef.current) / timeDiff;
          setTransferSpeed(speed);
          lastUpdateTimeRef.current = now;
          lastTransferredSizeRef.current = totalBytesSent;
        }
      }

      // Send completion signal with file hash
      setTransferStatus("verifying");
      setConnectionStatus("Verifying file integrity...");
    } catch (error) {
      console.error("[Home] Error during transfer:", error);
      setTransferStatus("failed");
      setErrorMessage(error instanceof Error ? error.message : "Transfer failed");
    }
  };

  /**
   * Complete receiver transfer and verify hash
   */
  const completeReceiverTransfer = async (
    chunks: Map<number, ArrayBuffer>,
    total: number
  ) => {
    try {
      setTransferStatus("verifying");
      setConnectionStatus("Verifying file integrity...");

      // Reassemble chunks in order
      const orderedChunks: ArrayBuffer[] = [];
      for (let i = 0; i < total; i++) {
        const chunk = chunks.get(i);
        if (!chunk) {
          throw new Error(`Missing chunk ${i}`);
        }
        orderedChunks.push(chunk);
      }

      const file = FileTransferService.reassembleChunks(orderedChunks);

      // Verify hash
      const receivedHash = await FileTransferService.generateFileHashFromBlob(file);
      setReceiverFileHash(receivedHash);

      // If we have expected hash, verify it matches
      if (expectedFileHash && receivedHash !== expectedFileHash) {
        setTransferStatus("corrupted");
        setConnectionStatus("File integrity check failed");
        setErrorMessage("SHA-256 hash mismatch. File may be corrupted.");
        return;
      }

      // Auto-download file
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = receivedFileName || `received-file-${Date.now()}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setTransferStatus("completed");
      setConnectionStatus("Transfer completed successfully");
    } catch (error) {
      console.error("[Home] Error completing transfer:", error);
      setTransferStatus("failed");
      setErrorMessage(error instanceof Error ? error.message : "Failed to complete transfer");
    }
  };

  /**
   * Retry transfer
   */
  const retryTransfer = () => {
    setTransferProgress(0);
    setTransferredSize(0);
    setTransferSpeed(0);
    setTransferStatus("idle");
    setErrorMessage(null);
    setReceivedChunks(new Map());
    setTotalChunks(0);
    transferStartTimeRef.current = null;

    if (selectedFile && peerConnection) {
      startTransfer(peerConnection);
    }
  };

  /**
   * Reset and start over
   */
  const reset = () => {
    setRoomId(null);
    setManualRoomInput("");
    setSelectedFile(null);
    setFileHash(null);
    setTransferStatus("idle");
    setTransferProgress(0);
    setTransferredSize(0);
    setTransferSpeed(0);
    setErrorMessage(null);
    setReceivedChunks(new Map());
    setTotalChunks(0);
    setConnectionStatus("Connected to signaling server");
    setIsReceiver(false);
    setReceivedFileName(null);
    setReceivedFileSize(0);
    peerConnection?.close();
    setPeerConnection(null);
    transferStartTimeRef.current = null;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/80">
      {/* Animated background gradient */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 animate-gradient" />
      </div>

      <div className="container py-8 sm:py-12 lg:py-16">
        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 gradient-text">
            P2P Web Share
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Direct browser-to-browser file transfer with zero server-side storage.
            Fast, secure, and completely private.
          </p>
        </div>

        {/* Main content */}
        <div className="max-w-3xl mx-auto">
          {!roomId ? (
            // Room creation/join flow
            <div className="space-y-6">
              {/* File upload zone - only for sender */}
              {!isReceiver && (
                <div className="slide-up">
                  <h2 className="text-xl font-semibold mb-4 text-foreground">
                    Select File to Share
                  </h2>
                  <FileUploadZone
                    onFileSelected={setSelectedFile}
                    disabled={isCreatingRoom || isJoiningRoom}
                  />
                </div>
              )}

              {/* File metadata preview - only for sender */}
              {!isReceiver && selectedFile && (
                <div className="slide-up">
                  <FileMetadataPreview file={selectedFile} hash={fileHash || undefined} />
                </div>
              )}

              {/* Create room button - only for sender */}
              {!isReceiver && selectedFile && (
                <div className="slide-up">
                  <Button
                    onClick={createRoom}
                    disabled={isCreatingRoom}
                    size="lg"
                    className="w-full h-12 text-base font-semibold glow-primary"
                  >
                    {isCreatingRoom ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Creating Room...
                      </>
                    ) : (
                      "Create Room & Share"
                    )}
                  </Button>
                </div>
              )}

              {/* Manual room join - only for sender */}
              {!isReceiver && (
                <div className="slide-up">
                  <div className="card-elegant p-6">
                    <h3 className="text-sm font-semibold text-foreground mb-3">
                      Or Join an Existing Room
                    </h3>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter Room ID (e.g., ABC123)"
                        value={manualRoomInput}
                        onChange={(e) => setManualRoomInput(e.target.value.toUpperCase())}
                        disabled={isJoiningRoom}
                        className="flex-1"
                      />
                      <Button
                        onClick={() => manualRoomInput && joinRoom(manualRoomInput)}
                        disabled={isJoiningRoom || !manualRoomInput}
                        size="lg"
                      >
                        {isJoiningRoom ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Receiver waiting state */}
              {isReceiver && !roomId && (
                <div className="slide-up">
                  <div className="card-elegant p-8 text-center">
                    <Download className="w-12 h-12 mx-auto mb-4 text-primary animate-bounce" />
                    <h2 className="text-2xl font-semibold text-foreground mb-2">
                      Ready to Receive
                    </h2>
                    <p className="text-muted-foreground mb-4">
                      Waiting for sender to connect and share a file...
                    </p>
                    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Connecting to room {receiverRoomId}
                    </div>
                  </div>
                </div>
              )}

              {/* Error message */}
              {errorMessage && (
                <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-destructive">Error</p>
                    <p className="text-xs text-destructive/80 mt-1">
                      {errorMessage}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            // Transfer dashboard
            <div className="space-y-6">
              {/* Room ID display - only for sender */}
              {!isReceiver && <RoomIdDisplay roomId={roomId} />}

              {/* Receiver status header */}
              {isReceiver && (
                <div className="card-elegant p-4 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Connected to Room: <span className="text-primary font-mono">{roomId}</span>
                  </p>
                </div>
              )}

              {/* Transfer dashboard */}
              <TransferDashboard
                status={transferStatus}
                progress={transferProgress}
                fileName={selectedFile?.name || receivedFileName || "Waiting for file..."}
                fileSize={selectedFile?.size || receivedFileSize || 0}
                transferredSize={transferredSize}
                transferSpeed={transferSpeed}
                connectionStatus={connectionStatus}
                errorMessage={errorMessage || undefined}
                onRetry={retryTransfer}
              />

              {/* Reset button */}
              {(transferStatus === "completed" ||
                transferStatus === "failed" ||
                transferStatus === "corrupted") && (
                <Button
                  onClick={reset}
                  variant="outline"
                  size="lg"
                  className="w-full"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Start Over
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-16 text-center text-xs text-muted-foreground">
          <p>
            All file transfers are encrypted and happen directly between peers.
            The server never stores or processes your files.
          </p>
        </div>
      </div>
    </div>
  );
}
