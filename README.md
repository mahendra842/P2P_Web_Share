# P2P Web Share — Direct Browser-to-Browser File Transfer

A lightweight, elegant, and production-ready decentralized file-sharing application where users can upload a file, generate a unique room link, and transfer files directly between browsers using WebRTC. The server acts only as a signaling relay and never stores or processes file data.

## Features

### Core Functionality

- **Drag-and-drop file upload** with 50 MB size limit enforcement
- **Unique room generation** with shareable links for easy peer discovery
- **Direct P2P file transfer** using WebRTC Data Channels with no server-side file storage
- **Automatic file chunking** with SHA-256 hash verification for integrity
- **Real-time transfer dashboard** showing connection status, progress, speed, and ETA
- **Automatic file download** upon successful transfer completion
- **Graceful disconnect handling** with error notifications and retry options

### Design & UX

- **Elegant dark-mode interface** with sophisticated color palette and smooth animations
- **Responsive design** that works seamlessly on desktop, tablet, and mobile
- **File metadata preview** showing name, size, type, and modification date
- **Copy-to-clipboard room link** for easy sharing
- **Animated progress bar** with real-time transfer statistics
- **Comprehensive error handling** with user-friendly notifications

## Architecture

### Backend

- **Node.js + Express** server for HTTP and WebSocket hosting
- **Socket.io** signaling server for WebRTC offer/answer/ICE candidate relay
- **Room management** with automatic cleanup of empty rooms
- **Zero file storage** — server only relays signaling messages

### Frontend

- **React 19** with modern hooks and state management
- **WebRTC peer connections** with automatic ICE candidate handling
- **FileReader API** for efficient file chunking and streaming
- **Crypto-JS** for SHA-256 hash generation and verification
- **Tailwind CSS 4** with custom dark-mode theme
- **Socket.io client** for real-time signaling

### File Transfer Protocol

1. **Sender** creates a room and generates file SHA-256 hash
2. **Receiver** joins room via unique link or manual room ID entry
3. **WebRTC connection** established through signaling server
4. **File chunks** (64 KB each) streamed through Data Channel
5. **Each chunk** includes: chunk ID, total count, hash, and data
6. **Receiver** reassembles chunks and verifies SHA-256 hash
7. **Auto-download** triggered upon successful verification

## Getting Started

### Prerequisites

- Node.js 22+ and pnpm 10+
- Modern browser with WebRTC support (Chrome, Firefox, Safari, Edge)
- Internet connection for signaling server

### Local Development

1. **Clone and install dependencies:**

```bash
cd p2p-web-share
pnpm install
```

2. **Start the development server:**

```bash
pnpm dev
```

The application will be available at `http://localhost:3000` (or next available port).

3. **Open in two browser windows:**
   - Window 1: Upload a file and create a room
   - Window 2: Enter the room ID or use the shared link to join
   - Transfer will begin automatically upon connection

### Production Build

```bash
pnpm build
pnpm start
```

The production build includes:
- Optimized React bundle
- Minified CSS and JavaScript
- Server-side bundling with esbuild
- Static file serving

## Project Structure

```
p2p-web-share/
├── client/                      # React frontend
│   ├── src/
│   │   ├── components/          # Reusable UI components
│   │   │   ├── FileUploadZone.tsx
│   │   │   ├── RoomIdDisplay.tsx
│   │   │   ├── TransferDashboard.tsx
│   │   │   └── FileMetadataPreview.tsx
│   │   ├── pages/
│   │   │   └── Home.tsx         # Main application page
│   │   ├── services/
│   │   │   ├── webrtcService.ts # WebRTC peer connection logic
│   │   │   └── fileTransferService.ts # File chunking and hashing
│   │   ├── index.css            # Tailwind + custom styles
│   │   └── main.tsx
│   └── index.html
├── server/
│   ├── socket.ts                # Socket.io signaling server
│   ├── routers.ts               # tRPC procedures
│   ├── db.ts                    # Database helpers
│   └── _core/
│       └── index.ts             # Server entry point
├── drizzle/
│   └── schema.ts                # Database schema
├── shared/
│   └── const.ts                 # Shared constants
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

## Key Components

### FileUploadZone

Elegant drag-and-drop upload component with:
- Visual feedback during drag operations
- File size validation (50 MB limit)
- Error messages for invalid files
- File metadata display after selection

### RoomIdDisplay

Shows the unique room ID with:
- Copy-to-clipboard functionality
- Full shareable link display
- Visual feedback on copy success

### TransferDashboard

Real-time transfer statistics including:
- Connection status indicator
- Progress percentage and animated bar
- Transfer speed (MB/s)
- Remaining file size
- Estimated time to completion (ETA)
- File integrity verification status

### FileMetadataPreview

Detailed file information display:
- File icon based on MIME type
- Name, size, and modification date
- SHA-256 hash (when available)
- Formatted metadata grid

## Configuration

### Environment Variables

The application uses the following environment variables (automatically injected):

- `DATABASE_URL` — MySQL/TiDB connection string
- `JWT_SECRET` — Session cookie signing secret
- `VITE_APP_ID` — Manus OAuth application ID
- `OAUTH_SERVER_URL` — Manus OAuth backend URL
- `NODE_ENV` — Environment (development/production)

### File Transfer Settings

Located in `client/src/services/fileTransferService.ts`:

- `CHUNK_SIZE` — 64 KB (optimal for WebRTC performance)
- `MAX_FILE_SIZE` — 50 MB (enforced on upload)

## API & Signaling

### Socket.io Events

**Sender → Server:**
- `create-room` — Create a new transfer room
- `send-offer` — Send WebRTC offer to peer
- `send-ice-candidate` — Relay ICE candidate
- `leave-room` — Explicitly leave room

**Receiver → Server:**
- `join-room` — Join existing room
- `send-answer` — Send WebRTC answer to peer
- `send-ice-candidate` — Relay ICE candidate

**Server → Peers:**
- `receive-offer` — WebRTC offer from remote peer
- `receive-answer` — WebRTC answer from remote peer
- `receive-ice-candidate` — ICE candidate from remote peer
- `peer-joined` — Notification that peer joined room
- `peer-disconnected` — Notification that peer left room

### WebRTC Data Channel

- **Channel name:** `file-transfer`
- **Message format:** `[chunkId(4)] [total(4)] [hash(64)] [data]`
- **Ordering:** Guaranteed (ordered: true)
- **Binary type:** ArrayBuffer

## Testing

### Manual Testing Checklist

- [ ] Drag-and-drop file upload works
- [ ] File size limit (50 MB) is enforced
- [ ] Room creation generates unique ID
- [ ] Room link can be copied to clipboard
- [ ] Receiver can join via room ID or link
- [ ] WebRTC connection establishes
- [ ] File transfers successfully
- [ ] Transfer speed and progress update in real-time
- [ ] SHA-256 hash verification passes
- [ ] File auto-downloads after completion
- [ ] Disconnect triggers error notification
- [ ] Retry button allows restarting transfer
- [ ] UI is responsive on mobile/tablet/desktop
- [ ] Dark mode is consistent across all screens

### Browser Compatibility

- ✅ Chrome/Chromium 90+
- ✅ Firefox 88+
- ✅ Safari 14.1+
- ✅ Edge 90+

Note: Private browsing modes may have limited WebRTC support.

## Deployment

### Manus Platform

The application is ready to deploy on Manus with built-in features:

1. **Click Publish** in the Management UI
2. **Custom domain** support available in Settings → Domains
3. **Automatic SSL/TLS** for all connections
4. **Auto-scaling** based on traffic

### Docker Deployment

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build
EXPOSE 3000
CMD ["pnpm", "start"]
```

### Environment Setup

For production deployment, ensure:

- `NODE_ENV=production`
- `DATABASE_URL` points to production database
- `JWT_SECRET` is a strong random string
- All OAuth credentials are configured
- SSL/TLS is enabled on reverse proxy

## Performance Considerations

### Chunk Size Optimization

- **64 KB chunks** balance memory usage and transfer efficiency
- Larger chunks reduce overhead but increase latency on loss
- Smaller chunks increase overhead but improve responsiveness

### Network Optimization

- **ICE candidates** are gathered from multiple STUN servers
- **Connection timeout** is 30 seconds (configurable)
- **Automatic reconnection** attempts up to 5 times

### Browser Optimization

- **Lazy loading** of components via React.lazy
- **Code splitting** for production bundle
- **CSS-in-JS** minimized with Tailwind purging

## Troubleshooting

### Connection Issues

**Problem:** Peers cannot connect
- Check firewall/NAT settings
- Verify STUN servers are accessible
- Try a different network (cellular vs WiFi)
- Check browser console for errors

**Problem:** Transfer is very slow
- Check network bandwidth
- Reduce chunk size if memory-constrained
- Close other bandwidth-intensive applications

### File Transfer Issues

**Problem:** File corrupted after transfer
- Verify SHA-256 hash in dashboard
- Check network stability during transfer
- Try with a smaller file first
- Restart browser and retry

**Problem:** Auto-download doesn't trigger
- Check browser download settings
- Verify file size is within limits
- Check browser console for errors
- Try manual download from browser

## Security Considerations

### Data Privacy

- **Zero server storage** — Files never touch the server
- **End-to-end encryption** — WebRTC uses DTLS/SRTP
- **No logging** — File content is never logged
- **Temporary rooms** — Rooms auto-cleanup after 30 minutes

### Best Practices

- Share room links only with intended recipients
- Use HTTPS in production (automatic on Manus)
- Keep browser and WebRTC libraries updated
- Don't transfer sensitive files over public WiFi

## Limitations

- Maximum file size: 50 MB
- Maximum concurrent rooms: Limited by server memory
- File transfer timeout: 30 minutes
- Requires modern browser with WebRTC support
- Peer must be online during entire transfer

## Future Enhancements

- [ ] Support for multiple file transfers
- [ ] Batch file uploads
- [ ] Compression before transfer
- [ ] Resume interrupted transfers
- [ ] Transfer history and statistics
- [ ] Custom room names
- [ ] Password-protected rooms
- [ ] Mobile app (React Native)

## License

MIT License — See LICENSE file for details

## Support

For issues, feature requests, or questions:

1. Check the troubleshooting section above
2. Review browser console for error messages
3. Verify network connectivity and firewall settings
4. Try with a different browser or device

## Screenshots

### Room Creation Screen

![Room Creation](./screenshots/room-creation.png)

- Elegant drag-and-drop upload zone
- File metadata preview
- Create room button

### Transfer Dashboard

![Transfer Dashboard](./screenshots/transfer-dashboard.png)

- Real-time progress bar
- Connection status indicator
- Transfer speed and ETA
- File metadata display

### Room Join Screen

![Room Join](./screenshots/room-join.png)

- Manual room ID entry
- Copy-to-clipboard room link
- Shareable URL display

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Acknowledgments

- WebRTC for peer-to-peer connectivity
- Socket.io for reliable signaling
- React for UI framework
- Tailwind CSS for styling
- Crypto-JS for SHA-256 hashing

---

**P2P Web Share** — Making file sharing fast, secure, and private.
