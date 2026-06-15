import { Server as HTTPServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";

/**
 * Room management structure
 * Tracks peers in each room and their connection state
 */
interface Room {
  id: string;
  peers: Map<string, PeerInfo>;
  createdAt: Date;
}

interface PeerInfo {
  socketId: string;
  joinedAt: Date;
}

/**
 * Socket.io signaling server for WebRTC peer connections
 * Handles room management and WebRTC offer/answer/ICE candidate relay
 * Server NEVER stores or processes file data
 */
export function setupSocketIO(httpServer: HTTPServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.NODE_ENV === "production" ? undefined : "*",
      methods: ["GET", "POST"],
    },
  });

  // In-memory room storage
  const rooms = new Map<string, Room>();

  /**
   * Generate a unique room ID
   * Format: 6 random alphanumeric characters for easy sharing
   */
  function generateRoomId(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let roomId = "";
    for (let i = 0; i < 6; i++) {
      roomId += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return roomId;
  }

  /**
   * Get or create a room
   */
  function getOrCreateRoom(roomId: string): Room {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        id: roomId,
        peers: new Map(),
        createdAt: new Date(),
      });
    }
    return rooms.get(roomId)!;
  }

  /**
   * Clean up empty rooms
   */
  function cleanupEmptyRoom(roomId: string): void {
    const room = rooms.get(roomId);
    if (room && room.peers.size === 0) {
      rooms.delete(roomId);
    }
  }

  // Socket connection handler
  io.on("connection", (socket: Socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    /**
     * Create a new room and return the room ID
     * Called by the sender when uploading a file
     */
    socket.on("create-room", (callback: (roomId: string) => void) => {
      const roomId = generateRoomId();
      const room = getOrCreateRoom(roomId);
      room.peers.set(socket.id, {
        socketId: socket.id,
        joinedAt: new Date(),
      });

      socket.join(roomId);
      console.log(`[Socket.io] Room created: ${roomId} by ${socket.id}`);

      callback(roomId);
    });

    /**
     * Join an existing room
     * Called by the receiver using the shared room ID
     */
    socket.on(
      "join-room",
      (
        roomId: string,
        callback: (
          success: boolean,
          message: string,
          peers?: string[]
        ) => void
      ) => {
        const room = rooms.get(roomId);

        if (!room) {
          console.log(`[Socket.io] Room not found: ${roomId}`);
          callback(false, "Room not found");
          return;
        }

        if (room.peers.size >= 2) {
          console.log(`[Socket.io] Room full: ${roomId}`);
          callback(false, "Room is full (max 2 peers)");
          return;
        }

        // Add peer to room
        room.peers.set(socket.id, {
          socketId: socket.id,
          joinedAt: new Date(),
        });

        socket.join(roomId);

        // Get list of other peers in the room
        const otherPeers = Array.from(room.peers.keys()).filter(
          (id) => id !== socket.id
        );

        console.log(
          `[Socket.io] Peer joined room: ${roomId}, peers: ${room.peers.size}`
        );

        // Notify the joining peer of other peers
        callback(true, "Successfully joined room", otherPeers);

        // Notify other peers that a new peer has joined
        socket.to(roomId).emit("peer-joined", {
          peerId: socket.id,
          timestamp: new Date().toISOString(),
        });
      }
    );

    /**
     * Relay WebRTC offer from sender to receiver
     */
    socket.on(
      "send-offer",
      (data: { roomId: string; offer: RTCSessionDescriptionInit }) => {
        const { roomId, offer } = data;
        socket.to(roomId).emit("receive-offer", {
          offer,
          from: socket.id,
          timestamp: new Date().toISOString(),
        });
        console.log(`[Socket.io] Offer relayed in room: ${roomId}`);
      }
    );

    /**
     * Relay WebRTC answer from receiver to sender
     */
    socket.on(
      "send-answer",
      (data: { roomId: string; answer: RTCSessionDescriptionInit }) => {
        const { roomId, answer } = data;
        socket.to(roomId).emit("receive-answer", {
          answer,
          from: socket.id,
          timestamp: new Date().toISOString(),
        });
        console.log(`[Socket.io] Answer relayed in room: ${roomId}`);
      }
    );

    /**
     * Relay ICE candidates for NAT traversal
     */
    socket.on(
      "send-ice-candidate",
      (data: { roomId: string; candidate: RTCIceCandidateInit }) => {
        const { roomId, candidate } = data;
        socket.to(roomId).emit("receive-ice-candidate", {
          candidate,
          from: socket.id,
          timestamp: new Date().toISOString(),
        });
      }
    );

    /**
     * Handle peer disconnection
     */
    socket.on("disconnect", () => {
      console.log(`[Socket.io] Client disconnected: ${socket.id}`);

      // Find and clean up rooms this peer was in
      rooms.forEach((room, roomId) => {
        if (room.peers.has(socket.id)) {
          room.peers.delete(socket.id);

          // Notify remaining peers
          io.to(roomId).emit("peer-disconnected", {
            peerId: socket.id,
            timestamp: new Date().toISOString(),
          });

          // Clean up empty rooms
          cleanupEmptyRoom(roomId);
          console.log(`[Socket.io] Peer removed from room: ${roomId}`);
        }
      });
    });

    /**
     * Handle explicit room leave
     */
    socket.on("leave-room", (roomId: string) => {
      const room = rooms.get(roomId);
      if (room) {
        room.peers.delete(socket.id);
        socket.leave(roomId);

        // Notify remaining peers
        io.to(roomId).emit("peer-disconnected", {
          peerId: socket.id,
          timestamp: new Date().toISOString(),
        });

        cleanupEmptyRoom(roomId);
        console.log(`[Socket.io] Peer left room: ${roomId}`);
      }
    });

    /**
     * Get room status (for debugging/monitoring)
     */
    socket.on(
      "get-room-status",
      (roomId: string, callback: (status: object | null) => void) => {
        const room = rooms.get(roomId);
        if (room) {
          callback({
            roomId: room.id,
            peerCount: room.peers.size,
            createdAt: room.createdAt,
          });
        } else {
          callback(null);
        }
      }
    );
  });

  return io;
}

export type { Room, PeerInfo };
