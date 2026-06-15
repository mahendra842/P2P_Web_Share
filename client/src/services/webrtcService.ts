import { io, Socket } from "socket.io-client";

/**
 * Configuration for WebRTC peer connection
 */
const RTCConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
  ],
};

/**
 * WebRTC peer connection manager
 * Handles peer connection lifecycle, data channels, and signaling
 */
export class WebRTCPeerConnection {
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private socket: Socket;
  private roomId: string;
  private peerId: string | null = null;
  private onDataChannelCallback: ((channel: RTCDataChannel) => void) | null =
    null;
  private onConnectionStateChangeCallback:
    | ((state: RTCPeerConnectionState) => void)
    | null = null;
  private onIceConnectionStateChangeCallback:
    | ((state: RTCIceConnectionState) => void)
    | null = null;

  constructor(socket: Socket, roomId: string) {
    this.socket = socket;
    this.roomId = roomId;
    this.setupSocketListeners();
  }

  /**
   * Setup Socket.io listeners for WebRTC signaling
   */
  private setupSocketListeners(): void {
    // Receive WebRTC offer from remote peer
    this.socket.on("receive-offer", async (data) => {
      const { offer, from } = data;
      this.peerId = from;

      try {
        if (!this.peerConnection) {
          this.createPeerConnection();
        }

        await this.peerConnection!.setRemoteDescription(
          new RTCSessionDescription(offer)
        );

        // Create and send answer
        const answer = await this.peerConnection!.createAnswer();
        await this.peerConnection!.setLocalDescription(answer);

        this.socket.emit("send-answer", {
          roomId: this.roomId,
          answer: answer,
        });
      } catch (error) {
        console.error("[WebRTC] Error handling offer:", error);
        throw error;
      }
    });

    // Receive WebRTC answer from remote peer
    this.socket.on("receive-answer", async (data) => {
      const { answer, from } = data;
      this.peerId = from;

      try {
        if (this.peerConnection) {
          await this.peerConnection.setRemoteDescription(
            new RTCSessionDescription(answer)
          );
        }
      } catch (error) {
        console.error("[WebRTC] Error handling answer:", error);
        throw error;
      }
    });

    // Receive ICE candidate from remote peer
    this.socket.on("receive-ice-candidate", async (data) => {
      const { candidate, from } = data;

      try {
        if (this.peerConnection && candidate) {
          await this.peerConnection.addIceCandidate(
            new RTCIceCandidate(candidate)
          );
        }
      } catch (error) {
        console.error("[WebRTC] Error adding ICE candidate:", error);
      }
    });

    // Handle peer disconnection
    this.socket.on("peer-disconnected", () => {
      this.handlePeerDisconnection();
    });

    // Handle peer joining
    this.socket.on("peer-joined", () => {
      console.log("[WebRTC] Peer joined the room");
    });
  }

  /**
   * Create RTCPeerConnection
   */
  private createPeerConnection(): void {
    this.peerConnection = new RTCPeerConnection({
      iceServers: RTCConfig.iceServers,
    });

    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit("send-ice-candidate", {
          roomId: this.roomId,
          candidate: event.candidate,
        });
      }
    };

    // Handle remote data channel (receiver side)
    this.peerConnection.ondatachannel = (event) => {
      this.dataChannel = event.channel;
      this.setupDataChannel();
      if (this.onDataChannelCallback) {
        this.onDataChannelCallback(this.dataChannel);
      }
    };

    // Monitor connection state
    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection!.connectionState;
      console.log(`[WebRTC] Connection state: ${state}`);

      if (state === "failed" || state === "disconnected") {
        this.handleConnectionFailure();
      }

      if (this.onConnectionStateChangeCallback) {
        this.onConnectionStateChangeCallback(state);
      }
    };

    // Monitor ICE connection state
    this.peerConnection.oniceconnectionstatechange = () => {
      const state = this.peerConnection!.iceConnectionState;
      console.log(`[WebRTC] ICE connection state: ${state}`);

      if (this.onIceConnectionStateChangeCallback) {
        this.onIceConnectionStateChangeCallback(state);
      }
    };
  }

  /**
   * Setup data channel for file transfer
   */
  private setupDataChannel(): void {
    if (!this.dataChannel) return;

    this.dataChannel.binaryType = "arraybuffer";

    this.dataChannel.onopen = () => {
      console.log("[WebRTC] Data channel opened");
    };

    this.dataChannel.onclose = () => {
      console.log("[WebRTC] Data channel closed");
      this.handleConnectionFailure();
    };

    this.dataChannel.onerror = (error) => {
      console.error("[WebRTC] Data channel error:", error);
      this.handleConnectionFailure();
    };
  }

  /**
   * Initialize as sender (create offer)
   */
  async initiateSender(): Promise<void> {
    try {
      this.createPeerConnection();

      // Create data channel for file transfer
      this.dataChannel = this.peerConnection!.createDataChannel("file-transfer", {
        ordered: true,
      });
      this.setupDataChannel();

      // Create and send offer
      const offer = await this.peerConnection!.createOffer();
      await this.peerConnection!.setLocalDescription(offer);

      this.socket.emit("send-offer", {
        roomId: this.roomId,
        offer: offer,
      });

      console.log("[WebRTC] Offer sent, waiting for answer...");
    } catch (error) {
      console.error("[WebRTC] Error initiating sender:", error);
      throw error;
    }
  }

  /**
   * Send data through data channel
   */
  sendData(data: ArrayBuffer): boolean {
    if (
      !this.dataChannel ||
      this.dataChannel.readyState !== "open"
    ) {
      console.warn("[WebRTC] Data channel not ready");
      return false;
    }

    try {
      this.dataChannel.send(data);
      return true;
    } catch (error) {
      console.error("[WebRTC] Error sending data:", error);
      return false;
    }
  }

  /**
   * Get data channel ready state
   */
  isDataChannelReady(): boolean {
    return this.dataChannel !== null && this.dataChannel.readyState === "open";
  }

  /**
   * Get connection state
   */
  getConnectionState(): RTCPeerConnectionState | null {
    return this.peerConnection?.connectionState || null;
  }

  /**
   * Get ICE connection state
   */
  getIceConnectionState(): RTCIceConnectionState | null {
    return this.peerConnection?.iceConnectionState || null;
  }

  /**
   * Register callback for data channel ready
   */
  onDataChannelReady(callback: (channel: RTCDataChannel) => void): void {
    this.onDataChannelCallback = callback;
  }

  /**
   * Register callback for connection state changes
   */
  onConnectionStateChange(
    callback: (state: RTCPeerConnectionState) => void
  ): void {
    this.onConnectionStateChangeCallback = callback;
  }

  /**
   * Register callback for ICE connection state changes
   */
  onIceConnectionStateChange(
    callback: (state: RTCIceConnectionState) => void
  ): void {
    this.onIceConnectionStateChangeCallback = callback;
  }

  /**
   * Handle connection failure
   */
  private handleConnectionFailure(): void {
    console.error("[WebRTC] Connection failed or disconnected");
    // Cleanup will be handled by the component
  }

  /**
   * Handle peer disconnection
   */
  private handlePeerDisconnection(): void {
    console.log("[WebRTC] Peer disconnected");
    this.close();
  }

  /**
   * Close peer connection
   */
  close(): void {
    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    this.peerId = null;
  }
}

/**
 * Socket.io connection manager
 */
export class SocketManager {
  private socket: Socket | null = null;

  /**
   * Connect to signaling server
   */
  connect(): Promise<Socket> {
    return new Promise((resolve, reject) => {
      try {
        this.socket = io(window.location.origin, {
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          reconnectionAttempts: 5,
        });

        this.socket.on("connect", () => {
          console.log("[Socket.io] Connected to signaling server");
          resolve(this.socket!);
        });

        this.socket.on("connect_error", (error) => {
          console.error("[Socket.io] Connection error:", error);
          reject(error);
        });

        this.socket.on("disconnect", () => {
          console.log("[Socket.io] Disconnected from signaling server");
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Get current socket instance
   */
  getSocket(): Socket | null {
    return this.socket;
  }

  /**
   * Disconnect from signaling server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

export default WebRTCPeerConnection;
