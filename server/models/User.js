const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../config/permissions');

const userSchema = mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    password: { 
        type: String, 
        required: function() { return !this.googleId; } // Password required only if googleId is not present
    },
    googleId: { type: String, unique: true, sparse: true }, // Sparse allows multiple nulls
    memberId: { type: String, unique: true, sparse: true },
    walletBalance: { type: Number, default: 0 },
    mobileNumber: { type: String },
    role: { 
        type: String, 
        enum: Object.values(ROLES), 
        default: ROLES.ASSOCIATE_MEMBER,
        index: true 
    },
    isSuspended: { type: Boolean, default: false }
}, { timestamps: true });

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function(enteredPassword) {
    if (!this.password) return false;
    return await bcrypt.compare(enteredPassword, this.password);
};

// Encrypt password using bcrypt
userSchema.pre('save', async function(next) {
    if (!this.isModified('password') || !this.password) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

module.exports = mongoose.model('User', userSchema);
