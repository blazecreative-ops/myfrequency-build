// Premiere room socket.io mini-service. Port 3003.
import { createServer } from "http";
import { Server, Socket } from "socket.io";

type Viewer = { id: string; name: string; role: "FAN" | "ARTIST"; isArtist: boolean; joinedAt: number };
type ChatMessage = { id: string; viewerId: string; name: string; content: string; timestamp: number; type: "user" | "system" };
type Playback = { isPlaying: boolean; positionSec: number; updatedAt: number; durationSec: number };
type Room = { premiereId: string; viewers: Map<string, Viewer>; chat: ChatMessage[]; playback: Playback };

const httpServer = createServer();
const io = new Server(httpServer, { path: "/", cors: { origin: "*", methods: ["GET", "POST"] }, pingTimeout: 60000, pingInterval: 25000 });
const rooms = new Map<string, Room>();
const viewerToRoom = new Map<string, string>();

function msgId() { return Math.random().toString(36).slice(2, 11); }
function nowMs() { return Date.now(); }
function currentPosition(pb: Playback): number { if (!pb.isPlaying) return pb.positionSec; const elapsed = (nowMs() - pb.updatedAt) / 1000; return Math.min(pb.durationSec, pb.positionSec + elapsed); }
function getOrCreateRoom(premiereId: string, durationSec = 222): Room {
  let room = rooms.get(premiereId);
  if (!room) { room = { premiereId, viewers: new Map(), chat: [], playback: { isPlaying: false, positionSec: 0, updatedAt: nowMs(), durationSec } }; rooms.set(premiereId, room); }
  return room;
}
function serializeRoom(room: Room) { return { premiereId: room.premiereId, viewers: Array.from(room.viewers.values()), chat: room.chat.slice(-50), playback: { ...room.playback, positionSec: currentPosition(room.playback) } }; }
function systemMessage(room: Room, content: string) { const msg: ChatMessage = { id: msgId(), viewerId: "system", name: "System", content, timestamp: nowMs(), type: "system" }; room.chat.push(msg); if (room.chat.length > 100) room.chat = room.chat.slice(-100); io.to(room.premiereId).emit("chat-message", msg); }

io.on("connection", (socket: Socket) => {
  console.log(`[premiere] connected: ${socket.id}`);

  socket.on("join-room", (data: { premiereId: string; viewer: { name: string; role: "FAN" | "ARTIST" }; durationSec?: number }) => {
    const { premiereId, viewer } = data;
    if (!premiereId || !viewer?.name) return;
    const room = getOrCreateRoom(premiereId, data.durationSec);
    const prevRoom = viewerToRoom.get(socket.id);
    if (prevRoom && prevRoom !== premiereId) { socket.leave(prevRoom); leaveRoom(socket.id); }
    const v: Viewer = { id: socket.id, name: viewer.name, role: viewer.role, isArtist: viewer.role === "ARTIST", joinedAt: nowMs() };
    room.viewers.set(socket.id, v);
    viewerToRoom.set(socket.id, premiereId);
    socket.join(premiereId);
    socket.emit("room-state", serializeRoom(room));
    socket.to(premiereId).emit("viewer-joined", v);
    systemMessage(room, `${v.name} entered the premiere`);
  });

  socket.on("chat", (data: { premiereId: string; content: string }) => {
    const { premiereId, content } = data;
    if (!premiereId || !content?.trim()) return;
    const room = rooms.get(premiereId);
    if (!room) return;
    const v = room.viewers.get(socket.id);
    if (!v) return;
    const trimmed = content.trim().slice(0, 500);
    const msg: ChatMessage = { id: msgId(), viewerId: v.id, name: v.name, content: trimmed, timestamp: nowMs(), type: "user" };
    room.chat.push(msg);
    if (room.chat.length > 100) room.chat = room.chat.slice(-100);
    io.to(premiereId).emit("chat-message", msg);
  });

  socket.on("artist-control", (data: { premiereId: string; action: "play" | "pause" | "seek"; positionSec?: number }) => {
    const { premiereId, action } = data;
    const room = rooms.get(premiereId);
    if (!room) return;
    const v = room.viewers.get(socket.id);
    if (!v || !v.isArtist) return;
    if (action === "play") { room.playback.isPlaying = true; room.playback.positionSec = data.positionSec ?? currentPosition(room.playback); room.playback.updatedAt = nowMs(); }
    else if (action === "pause") { room.playback.isPlaying = false; room.playback.positionSec = data.positionSec ?? currentPosition(room.playback); room.playback.updatedAt = nowMs(); }
    else if (action === "seek" && typeof data.positionSec === "number") { room.playback.positionSec = data.positionSec; room.playback.updatedAt = nowMs(); }
    io.to(premiereId).emit("playback-update", { isPlaying: room.playback.isPlaying, positionSec: room.playback.positionSec, updatedAt: room.playback.updatedAt, durationSec: room.playback.durationSec });
  });

  socket.on("disconnect", () => { leaveRoom(socket.id); });
  socket.on("error", (err: unknown) => { console.error(`[premiere] socket error (${socket.id}):`, err); });
});

function leaveRoom(socketId: string) {
  const premiereId = viewerToRoom.get(socketId);
  if (!premiereId) return;
  const room = rooms.get(premiereId);
  if (!room) { viewerToRoom.delete(socketId); return; }
  const v = room.viewers.get(socketId);
  room.viewers.delete(socketId);
  viewerToRoom.delete(socketId);
  if (v) { io.to(premiereId).emit("viewer-left", { viewerId: socketId }); systemMessage(room, `${v.name} left the premiere`); }
  if (room.viewers.size === 0) { setTimeout(() => { const r = rooms.get(premiereId); if (r && r.viewers.size === 0) { rooms.delete(premiereId); } }, 60_000); }
}

const PORT = 3003;
httpServer.listen(PORT, () => { console.log(`[premiere] socket.io service running on port ${PORT}`); });
process.on("SIGTERM", () => { httpServer.close(() => process.exit(0)); });
process.on("SIGINT", () => { httpServer.close(() => process.exit(0)); });
