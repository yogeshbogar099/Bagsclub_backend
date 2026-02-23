const admin = require('../config/firebase');

const ORDER_COST = 10; // Fixed cost per order

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
const createOrder = async (req, res) => {
    const { fileName, fileUrl } = req.body;

    if (!fileName || !fileUrl) {
        res.status(400).json({ message: 'Please provide file name and URL' });
        return;
    }

    const db = admin.firestore();
    const userRef = db.collection('users').doc(String(req.user._id));

    try {
        await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            if (!userDoc.exists) {
                throw new Error('User not found');
            }

            const currentBalance = Number(userDoc.data().walletBalance || 0);
            if (currentBalance < ORDER_COST) {
                throw new Error('Insufficient funds');
            }

            const newBalance = currentBalance - ORDER_COST;

            // 1. Deduct Money
            t.update(userRef, { walletBalance: newBalance });

            // 2. Create Transaction Record
            const txRef = db.collection('transactions').doc();
            t.set(txRef, {
                user: String(req.user._id),
                amount: ORDER_COST,
                type: 'Debit',
                status: 'Success',
                reference: `ORD-${Date.now()}`,
                description: `Payment for Order: ${fileName}`,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

            // 3. Create Order
            const orderRef = db.collection('orders').doc();
            t.set(orderRef, {
                user: String(req.user._id),
                fileName,
                fileUrl,
                memberId: req.user.memberId,
                status: 'Pending',
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
            
            // Return data needs to be constructed since we can't await inside transaction result easily for res
        });

        res.status(201).json({ message: 'Order created and paid successfully' });
    } catch (error) {
        console.error('Order Creation Error:', error);
        if (error.message === 'Insufficient funds') {
            res.status(400).json({ message: 'Insufficient funds. Please add money to your wallet.' });
        } else {
            res.status(500).json({ message: 'Server Error' });
        }
    }
};

// @desc    Get all orders for logged in user
// @route   GET /api/orders
// @access  Private
const getOrders = async (req, res) => {
    try {
        const db = admin.firestore();
        const snap = await db.collection('orders')
            .where('user', '==', String(req.user._id))
            .get();
        const orders = snap.docs.map(d => ({ _id: d.id, ...d.data() }));
        // Sort in memory to avoid composite index requirement
        orders.sort((a, b) => {
            const dateA = a.createdAt ? a.createdAt.toDate() : new Date(0);
            const dateB = b.createdAt ? b.createdAt.toDate() : new Date(0);
            return dateB - dateA;
        });
        res.json(orders);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get all orders (Admin)
// @route   GET /api/orders/all
// @access  Private (Admin)
const getAllOrders = async (req, res) => {
    try {
        const db = admin.firestore();
        const snap = await db.collection('orders')
            .orderBy('createdAt', 'desc')
            .get();
        const orders = snap.docs.map(d => ({ _id: d.id, ...d.data() }));
        res.json(orders);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Update order status (Admin)
// @route   PUT /api/orders/:id/status
// @access  Private (Admin)
const updateOrderStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['Pending', 'Printing Completed', 'Improper', 'Dispatched'];

    if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
    }

    try {
        const db = admin.firestore();
        await db.collection('orders').doc(id).update({ status });
        res.json({ message: 'Order status updated', status });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    createOrder,
    getOrders,
    getAllOrders,
    updateOrderStatus
};
