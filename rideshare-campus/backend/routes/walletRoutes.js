const express = require('express');
const { addMoney, getWalletSummary } = require('../controllers/walletController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', getWalletSummary);
router.post('/add', addMoney);

module.exports = router;
