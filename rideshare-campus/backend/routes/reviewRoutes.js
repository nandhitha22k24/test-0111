const express = require('express');
const {
  createReview,
  listReviewableRides,
  listReviews
} = require('../controllers/reviewController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', listReviews);
router.get('/eligible', requireAuth, listReviewableRides);
router.post('/', requireAuth, createReview);

module.exports = router;
