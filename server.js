const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const socketIo = require('socket.io');
const http = require('http');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: process.env.CLIENT_URL || "http://localhost:3000",
        methods: ["GET", "POST", "PUT", "DELETE"]
    }
});

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use('/uploads', express.static(uploadsDir));

// Database connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/educonnect', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
    .then(() => console.log('✅ MongoDB connected successfully'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// Import routes
const authRoutes = require('./routes/auth');
const classRoutes = require('./routes/classes');
const resourceRoutes = require('./routes/resources');

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/resources', resourceRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'success',
        message: 'EduConnect API is running',
        timestamp: new Date().toISOString()
    });
});

// Socket.io for real-time features
io.on('connection', (socket) => {
    console.log(`🔗 User connected: ${socket.id}`);

    // Join classroom
    socket.on('join-classroom', (classroomId) => {
        if (classroomId) {
            socket.join(classroomId);
            console.log(`👥 User ${socket.id} joined classroom ${classroomId}`);

            // Broadcast to others in the room
            socket.to(classroomId).emit('user-joined', {
                userId: socket.id,
                message: 'A new user joined the classroom',
                timestamp: new Date().toISOString()
            });
        }
    });

    // Handle chat messages
    socket.on('send-message', (data) => {
        try {
            if (data.classroomId) {
                // Broadcast to everyone in the classroom including sender
                io.to(data.classroomId).emit('receive-message', {
                    ...data,
                    id: Date.now().toString(),
                    timestamp: new Date().toISOString()
                });
            }
        } catch (error) {
            console.error('❌ Error handling message:', error);
        }
    });

    // Handle whiteboard drawing
    socket.on('whiteboard-draw', (data) => {
        if (data.classroomId) {
            // Broadcast to others in the classroom
            socket.to(data.classroomId).emit('whiteboard-draw', data);
        }
    });

    // Handle clear whiteboard
    socket.on('clear-whiteboard', (data) => {
        if (data.classroomId) {
            socket.to(data.classroomId).emit('whiteboard-cleared', data);
        }
    });

    socket.on('disconnect', () => {
        console.log(`🔌 User disconnected: ${socket.id}`);
    });
});

// Handle 404
app.use('*', (req, res) => {
    res.status(404).json({ message: 'API route not found' });
});

// Error handling
app.use((error, req, res, next) => {
    console.error('💥 Error:', error);
    res.status(500).json({
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📚 EduConnect Backend - Production Ready`);
});