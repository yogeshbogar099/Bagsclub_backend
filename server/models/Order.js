const mongoose = require('mongoose');

const orderSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    fileName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    status: {
        type: String,
        enum: ['Pending', 'Completed', 'Improper'],
        default: 'Pending'
    },
    memberId: { type: String } // Snapshot of member ID at time of order
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
