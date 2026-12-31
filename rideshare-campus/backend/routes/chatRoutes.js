const express = require('express');
const {
  getContacts,
  getMessages,
  getNotifications,
  sendMessage
} = require('../controllers/chatController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/contacts', getContacts);
router.get('/messages/:conversationId', getMessages);
router.post('/messages', sendMessage);
router.get('/notifications', getNotifications);

module.exports = router;
