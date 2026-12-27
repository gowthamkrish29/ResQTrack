import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import { initOverdueScheduler } from './services/overdueMonitor.js';
import { seedDatabase } from './utils/seed.js';
import User from './models/User.js';

// Route Imports
import authRoutes from './routes/authRoutes.js';
import checkpointRoutes from './routes/checkpointRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import caseRoutes from './routes/caseRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import userRoutes from './routes/userRoutes.js';
import gpsRoutes from './routes/gpsRoutes.js';
import trackingRoutes from './routes/trackingRoutes.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Socket.IO Setup
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

app.set('io', io);

// Socket.IO Connection Handler
io.on('connection', (socket) => {
  console.log(`[Socket.IO] New client connected: ${socket.id}`);

  socket.on('join:room', (room) => {
    socket.join(room);
    console.log(`[Socket.IO] Client ${socket.id} joined room: ${room}`);
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    system: 'ResQTrack API',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/checkpoints', checkpointRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/gps', gpsRoutes);
app.use('/api/tracking', trackingRoutes);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found`,
  });
});

// Central Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Start Server and Database
const startServer = async () => {
  try {
    await connectDB();

    // Auto seed if no users exist
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('[ResQTrack] No users found. Auto-seeding initial database...');
      await seedDatabase();
    }

    // Initialize overdue deadline background checker
    initOverdueScheduler(io);

    server.listen(PORT, () => {
      console.log('====================================================');
      console.log(`🚀 ResQTrack Server running on http://localhost:${PORT}`);
      console.log(`🛰️  Real-time Socket.IO initialized`);
      console.log(`⏱️  Overdue monitoring daemon active`);
      console.log('====================================================');
    });
  } catch (err) {
    console.error('[ResQTrack Server Init Failure]:', err);
    process.exit(1);
  }
};

startServer();
