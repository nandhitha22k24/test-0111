const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config/env');
const User = require('./models/User');
const Session = require('./models/Session');
const Message = require('./models/Message');
const { COOKIE_NAME, parseCookies } = require('./middleware/security');

const onlineUsers = new Map(); // userId -> Set<socketId>
let ioInstance = null;

function isUserOnline(userId) {
  const set = onlineUsers.get(String(userId));
  return Boolean(set && set.size > 0);
}

function getOnlineUserIds() {
  return Array.from(onlineUsers.keys());
}

function getIO() {
  return ioInstance;
}

function buildDirectConversationId(userA, userB) {
  return [String(userA), String(userB)].sort().join('_');
}

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.clientOrigin || true,
      credentials: true
    }
  });

  // Authenticate every socket connection via HttpOnly cookie or auth.token
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim() ||
        cookies[COOKIE_NAME];

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      if (!payload?.sub || !payload?.jti) {
        return next(new Error('Invalid session token'));
      }

      const session = await Session.findOne({ jti: payload.jti });
      if (!session || session.revokedAt || session.expiresAt <= new Date()) {
        return next(new Error('Session expired or revoked'));
      }

      const user = await User.findById(payload.sub);
      if (!user || user.isActive === false) {
        return next(new Error('Account unavailable'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Join personal room and default campus lounge room
    socket.join(`user:${userId}`);
    socket.join('campus-general');

    io.emit('presence:update', {
      userId,
      online: true,
      onlineUserIds: getOnlineUserIds()
    });

    socket.on('conversation:join', (conversationId) => {
      const cleanId = String(conversationId || '').trim();
      if (!cleanId) return;
      socket.join(cleanId);
    });

    socket.on('typing:start', ({ conversationId } = {}) => {
      if (!conversationId) return;
      socket.to(String(conversationId)).emit('typing:update', {
        conversationId,
        userId,
        fullName: socket.user.fullName,
        isTyping: true
      });
    });

    socket.on('typing:stop', ({ conversationId } = {}) => {
      if (!conversationId) return;
      socket.to(String(conversationId)).emit('typing:update', {
        conversationId,
        userId,
        fullName: socket.user.fullName,
        isTyping: false
      });
    });

    socket.on('message:send', async (payload = {}, ack) => {
      try {
        const text = String(payload.text || '').trim();
        const recipientId = payload.recipientId ? String(payload.recipientId).trim() : null;
        const conversationId =
          payload.conversationId ||
          (recipientId ? buildDirectConversationId(userId, recipientId) : 'campus-general');

        if (!text) {
          throw new Error('Message text cannot be empty.');
        }
        if (text.length > 1000) {
          throw new Error('Message must be 1000 characters or less.');
        }

        const msg = await Message.create({
          conversationId,
          sender: socket.user._id,
          senderName: socket.user.fullName,
          recipient: recipientId || null,
          text
        });

        const formatted = {
          id: msg._id.toString(),
          conversationId: msg.conversationId,
          sender: userId,
          senderName: socket.user.fullName,
          recipient: recipientId,
          text: msg.text,
          createdAt: msg.createdAt
        };

        io.to(conversationId).emit('message:new', formatted);
        if (recipientId) {
          io.to(`user:${recipientId}`).emit('notification:new', {
            type: 'message',
            title: `New message from ${socket.user.fullName}`,
            body: text.slice(0, 80),
            conversationId,
            createdAt: msg.createdAt
          });
        }

        if (typeof ack === 'function') {
          ack({ ok: true, message: formatted });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Could not send message.' });
        }
      }
    });

    socket.on('disconnect', () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
          io.emit('presence:update', {
            userId,
            online: false,
            onlineUserIds: getOnlineUserIds()
          });
        }
      }
    });
  });

  ioInstance = io;
  return io;
}

module.exports = {
  initSocketServer,
  getIO,
  isUserOnline,
  getOnlineUserIds,
  buildDirectConversationId
};
