const crypto = require('crypto');
const User = require('../models/User');
const WalletTransaction = require('../models/WalletTransaction');
const AppError = require('../utils/AppError');
const { createNotification } = require('./notificationController');

function generateRef(prefix = 'TXN') {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function roundMoney(value) {
  return Number(Number(value || 0).toFixed(2));
}

async function recordCredit({
  userId,
  amount,
  type = 'credit',
  description,
  relatedRide = null,
  relatedBooking = null
}) {
  const cleanAmount = roundMoney(amount);
  if (cleanAmount <= 0) return null;

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $inc: { walletBalance: cleanAmount } },
    { new: true }
  );

  if (!updatedUser) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  const tx = await WalletTransaction.create({
    reference: generateRef(type === 'fuel_contribution' ? 'FUEL' : type === 'refund' ? 'RFD' : 'CRD'),
    user: userId,
    type,
    direction: 'in',
    amount: cleanAmount,
    balanceAfter: roundMoney(updatedUser.walletBalance),
    description,
    relatedRide,
    relatedBooking,
    status: 'completed'
  });

  return { user: updatedUser, transaction: tx };
}

async function recordDebit({
  userId,
  amount,
  type = 'ride_payment',
  description,
  relatedRide = null,
  relatedBooking = null
}) {
  const cleanAmount = roundMoney(amount);
  if (cleanAmount <= 0) return null;

  // Conditional atomic update ensures balance never drops below zero.
  const updatedUser = await User.findOneAndUpdate(
    { _id: userId, walletBalance: { $gte: cleanAmount } },
    { $inc: { walletBalance: -cleanAmount } },
    { new: true }
  );

  if (!updatedUser) {
    throw new AppError(
      `Insufficient wallet balance. Please add at least $${cleanAmount.toFixed(2)} in My Wallet.`,
      400,
      'INSUFFICIENT_BALANCE'
    );
  }

  const tx = await WalletTransaction.create({
    reference: generateRef('PAY'),
    user: userId,
    type,
    direction: 'out',
    amount: cleanAmount,
    balanceAfter: roundMoney(updatedUser.walletBalance),
    description,
    relatedRide,
    relatedBooking,
    status: 'completed'
  });

  return { user: updatedUser, transaction: tx };
}

async function getWalletSummary(req, res) {
  const typeFilter = String(req.query.type || '').trim();
  const txQuery = { user: req.user._id };
  if (['credit', 'ride_payment', 'fuel_contribution', 'refund'].includes(typeFilter)) {
    txQuery.type = typeFilter;
  }

  const [user, transactions, totals] = await Promise.all([
    User.findById(req.user._id).lean(),
    WalletTransaction.find(txQuery).sort({ createdAt: -1 }).limit(100).lean(),
    WalletTransaction.aggregate([
      { $match: { user: req.user._id, status: 'completed' } },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' }
        }
      }
    ])
  ]);

  const byType = {};
  for (const row of totals) {
    byType[row._id] = roundMoney(row.total);
  }

  return res.json({
    balance: roundMoney(user?.walletBalance ?? 0),
    totals: {
      credits: roundMoney((byType.credit || 0) + (byType.refund || 0)),
      ridePayments: byType.ride_payment || 0,
      fuelContributions: byType.fuel_contribution || 0
    },
    transactions
  });
}

async function addMoney(req, res) {
  const amount = roundMoney(req.body.amount);
  const note = String(req.body.note || '').trim();

  if (Number.isNaN(amount) || amount < 1 || amount > 1000) {
    throw new AppError('Please enter an amount between $1.00 and $1,000.00.', 400, 'INVALID_AMOUNT');
  }

  const { user, transaction } = await recordCredit({
    userId: req.user._id,
    amount,
    type: 'credit',
    description: note || 'Wallet top-up credit'
  });

  await createNotification({
    userId: req.user._id,
    type: 'wallet',
    title: 'Wallet credited',
    body: `$${amount.toFixed(2)} added to your RideShare Campus wallet. New balance: $${roundMoney(user.walletBalance).toFixed(2)}.`,
    link: '/wallet'
  });

  return res.status(201).json({
    message: `$${amount.toFixed(2)} added to your wallet.`,
    balance: roundMoney(user.walletBalance),
    transaction
  });
}

module.exports = {
  getWalletSummary,
  addMoney,
  recordCredit,
  recordDebit
};
