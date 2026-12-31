const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    jti: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    userAgent: {
      type: String,
      default: 'Unknown device',
      maxlength: 300
    },
    ipAddress: {
      type: String,
      default: 'unknown',
      maxlength: 64
    },
    expiresAt: {
      type: Date,
      required: true
    },
    revokedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Automatically remove expired session records via MongoDB TTL index.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

sessionSchema.virtual('isActive').get(function isActive() {
  return !this.revokedAt && this.expiresAt > new Date();
});

sessionSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.jti;
    return ret;
  }
});

module.exports = mongoose.model('Session', sessionSchema);
