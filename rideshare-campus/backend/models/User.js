const mongoose = require('mongoose');

const FULL_NAME_PATTERN = /^[A-Za-z][A-Za-z\s'.-]{1,79}$/;
const COLLEGE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STUDENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/-]{3,23}$/;

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters.'],
      maxlength: [80, 'Full name must be under 80 characters.'],
      match: [FULL_NAME_PATTERN, 'Full name may only contain letters, spaces, hyphens, apostrophes, and periods.']
    },
    email: {
      type: String,
      required: [true, 'College Email is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [COLLEGE_EMAIL_PATTERN, 'Please enter a valid college email address.']
    },
    emailDomain: {
      type: String,
      lowercase: true,
      trim: true
    },
    studentId: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
      match: [
        STUDENT_ID_PATTERN,
        'Student ID must be 4–24 characters using letters, numbers, hyphens, or slashes.'
      ]
    },
    passwordHash: {
      type: String,
      select: false
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local'
    },
    googleId: {
      type: String,
      trim: true
    },
    department: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Campus Member'
    },
    role: {
      type: String,
      enum: ['student', 'faculty', 'admin'],
      default: 'student'
    },
    lastLoginAt: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

userSchema.virtual('initials').get(function getInitials() {
  return (this.fullName || 'RS')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
});

userSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);
