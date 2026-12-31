const User = require('../models/User');
const Message = require('../models/Message');
const Booking = require('../models/Booking');
const Ride = require('../models/Ride');
const AppError = require('../utils/AppError');
const { buildDirectConversationId, getIO, isUserOnline } = require('../socket');

async function getContacts(req, res) {
  const currentUserId = req.user._id.toString();

  const users = await User.find({
    _id: { $ne: req.user._id },
    isActive: { $ne: false }
  })
    .select('fullName email department studentId role')
    .sort({ fullName: 1 })
    .limit(50)
    .lean();

  const contacts = [
    {
      id: 'campus-general',
      conversationId: 'campus-general',
      fullName: 'Campus Rides Lounge',
      subtitle: 'Shared group chat for all verified students',
      isGroup: true,
      online: true
    },
    ...users.map((u) => ({
      id: u._id.toString(),
      conversationId: buildDirectConversationId(currentUserId, u._id.toString()),
      fullName: u.fullName,
      email: u.email,
      subtitle: u.department || 'Campus Student',
      studentId: u.studentId || null,
      isGroup: false,
      online: isUserOnline(u._id.toString())
    }))
  ];

  return res.json({ contacts });
}

async function getMessages(req, res) {
  const conversationId = String(req.params.conversationId || '').trim();
  if (!conversationId) {
    throw new AppError('Conversation ID is required.', 400, 'INVALID_CONVERSATION');
  }

  // Ensure direct-message conversations can only be read by participants.
  if (conversationId !== 'campus-general') {
    const parts = conversationId.split('_');
    if (parts.length !== 2 || !parts.includes(req.user._id.toString())) {
      throw new AppError('You are not authorized to view this conversation.', 403, 'FORBIDDEN');
    }
  }

  const messages = await Message.find({ conversationId })
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();

  return res.json({
    conversationId,
    messages: messages.map((m) => ({
      id: m._id.toString(),
      conversationId: m.conversationId,
      sender: m.sender.toString(),
      senderName: m.senderName || 'Campus Student',
      recipient: m.recipient ? m.recipient.toString() : null,
      text: m.text,
      createdAt: m.createdAt
    }))
  });
}

async function sendMessage(req, res) {
  const text = String(req.body.text || '').trim();
  const recipientId = req.body.recipientId ? String(req.body.recipientId).trim() : null;
  const userId = req.user._id.toString();
  const conversationId =
    req.body.conversationId ||
    (recipientId ? buildDirectConversationId(userId, recipientId) : 'campus-general');

  if (!text) {
    throw new AppError('Message text cannot be empty.', 400, 'EMPTY_MESSAGE');
  }
  if (text.length > 1000) {
    throw new AppError('Message must be 1000 characters or less.', 400, 'MESSAGE_TOO_LONG');
  }

  const msg = await Message.create({
    conversationId,
    sender: req.user._id,
    senderName: req.user.fullName,
    recipient: recipientId || null,
    text
  });

  const formatted = {
    id: msg._id.toString(),
    conversationId: msg.conversationId,
    sender: userId,
    senderName: req.user.fullName,
    recipient: recipientId,
    text: msg.text,
    createdAt: msg.createdAt
  };

  const io = getIO();
  if (io) {
    io.to(conversationId).emit('message:new', formatted);
  }

  return res.status(201).json({ message: formatted });
}

async function getNotifications(req, res) {
  const [recentBookings, recentRides] = await Promise.all([
    Booking.find({ passenger: req.user._id })
      .populate('ride', 'origin destination departureAt')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    Ride.find({ status: { $ne: 'cancelled' }, departureAt: { $gte: new Date() } })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean()
  ]);

  const notifications = [
    ...recentBookings.map((b) => ({
      id: `booking-${b._id}`,
      type: b.status === 'cancelled' ? 'cancelled' : 'booking',
      title:
        b.status === 'cancelled'
          ? `Booking ${b.bookingCode || ''} cancelled`
          : `Booking ${b.bookingCode || ''} confirmed`,
      body: b.ride
        ? `${b.ride.origin} → ${b.ride.destination} (${b.seatsBooked} seat${b.seatsBooked === 1 ? '' : 's'})`
        : `${b.seatsBooked} seat(s) reserved`,
      createdAt: b.updatedAt || b.createdAt
    })),
    ...recentRides.map((r) => ({
      id: `ride-${r._id}`,
      type: 'ride',
      title: 'Upcoming campus ride available',
      body: `${r.driverName}: ${r.origin} → ${r.destination} (${r.seatsAvailable} seats left)`,
      createdAt: r.createdAt
    }))
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return res.json({ notifications });
}

module.exports = { getContacts, getMessages, sendMessage, getNotifications };
