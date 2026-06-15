import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"]
    }
});

// Database state tracker
const rooms = {};

io.on('connection', (socket) => {
    let currentRoomId = null;

    // 1. Host creates a clean room structure
    socket.on('create-room', ({ title, options }, callback) => {
        const roomId = Math.random().toString(36).substring(2, 8);

        rooms[roomId] = {
            title,
            options,
            votes: options.reduce((acc, opt) => ({ ...acc, [opt]: 0 }), {}),
            votedUsers: [],
            locked: false,
            activeUsersCount: 0 // Live attendee counter tracker
        };

        callback({ success: true, roomId });
    });

    // 2. User joins a room
    socket.on('join-room', (roomId, callback) => {
        if (!rooms[roomId]) {
            return callback({ success: false, message: "Room not found!" });
        }

        currentRoomId = roomId;
        socket.join(roomId);

        // Increment total active people viewing this poll right now
        rooms[roomId].activeUsersCount++;
        io.to(roomId).emit('room-updated', rooms[roomId]);

        callback({ success: true, roomData: rooms[roomId] });
    });

    // 3. User casts a vote securely
    socket.on('cast-vote', ({ roomId, option, userId }) => {
        const room = rooms[roomId];
        if (!room || room.locked || room.votedUsers.includes(userId)) return;

        room.votes[option] = (room.votes[option] || 0) + 1;
        room.votedUsers.push(userId);

        io.to(roomId).emit('room-updated', room);
    });

    // 4. Feature: Broadcast floating interactive reaction emojis instantly
    socket.on('send-reaction', ({ roomId, emoji }) => {
        if (!rooms[roomId]) return;
        // Broadcast back to everyone in the room instantly
        io.to(roomId).emit('incoming-reaction', { emoji, id: Math.random() });
    });

    // 5. Feature: Nudge doorbell ping from voter to host
    socket.on('ping-host', (roomId) => {
        if (!rooms[roomId]) return;
        io.to(roomId).emit('host-nudged');
    });

    // 6. Host locks and seals option choices
    socket.on('lock-poll', (roomId) => {
        if (!rooms[roomId]) return;
        rooms[roomId].locked = true;
        io.to(roomId).emit('room-updated', rooms[roomId]);
    });

    // Clean disconnect tracking handling
    socket.on('disconnect', () => {
        if (currentRoomId && rooms[currentRoomId]) {
            rooms[currentRoomId].activeUsersCount = Math.max(0, rooms[currentRoomId].activeUsersCount - 1);
            io.to(currentRoomId).emit('room-updated', rooms[currentRoomId]);
        }
    });
});

server.listen(3001, () => {
    console.log("Decide For Me Backend Engine running smoothly on port 3001");
});