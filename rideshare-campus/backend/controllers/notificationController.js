const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { getIO } = require('../socket');

async function createNotification({ userId, type, title, body, link = '/dashboard' }) {
  if (!userId) return null;

  const notification = await Notification.create({
    user: userId,
    type,
    title,
    body,
    link
  });

  const io = getIO();
  if (io) {
    io.to(`user:${userId.toString()}`).emit('notification:new', {
      id: notification._id.toString(),
      type: notification.type,
      title: notification.title,
      body: notification.body,
      link: notification.link,
      read: false,
      createdAt: notification.createdAt
    });
  }

  return notification;
}

async function listNotifications(req, res) {
  const filter = { user: req.user._id };
  const unreadOnly = String(req.query.unread || '').toLowerCase() === 'true';
  if (unreadOnly) {
    filter.read = false;
  }

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ user: req.user._id, read: false })
  ]);

  return res.json({
    unreadCount,
    notifications: notifications.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      read: Boolean(n.read),
      readAt: n.readAt,
      createdAt: n.createdAt
    }))
  });
}

async function markAsRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  );

  if (!notification) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }

  const unreadCount = await Notification.countDocuments({
    user: req.user._id,
    read: false
  });

  return res.json({
    message: 'Notification marked as read.',
    unreadCount,
    notification
  });
}

async function markAllAsRead(req, res) {
  await Notification.updateMany(
    { user: req.user._id, read: false },
    { $set: { read: true, readAt: new Date() } }
  );

  return res.json({
    message: 'All notifications marked as read.',
    unreadCount: 0
  });
}

module.exports = {
  createNotification,
  listNotifications,
  markAsRead,
  markAllAsRead
};
