const admin = require('../config/firebase');

// @desc    Add money (Simulate)
// @route   POST /api/wallet/add
// @access  Private
const addMoney = async (req, res) => {
    const { amount, reference } = req.body;

    if (!amount || amount <= 0) {
        res.status(400).json({ message: 'Invalid amount' });
        return;
    }

    try {
        const db = admin.firestore();
        const txData = {
            user: String(req.user._id),
            amount: Number(amount),
            type: 'Credit',
            status: 'Success',
            reference: reference || `REF-${Date.now()}`,
            description: 'Wallet Top-up',
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        };
        const txRef = await db.collection('transactions').add(txData);
        const txDoc = await txRef.get();

        const userRef = db.collection('users').doc(String(req.user._id));
        const userDoc = await userRef.get();
        const currentBalance = userDoc.exists ? Number(userDoc.data().walletBalance || 0) : 0;
        const newBalance = currentBalance + Number(amount);
        await userRef.set({ walletBalance: newBalance }, { merge: true });

        res.json({
            message: 'Money added successfully',
            newBalance,
            transaction: { _id: txRef.id, ...txDoc.data() }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get wallet transactions
// @route   GET /api/wallet/transactions
// @access  Private
const getTransactions = async (req, res) => {
    try {
        const db = admin.firestore();
        const snap = await db.collection('transactions')
            .where('user', '==', String(req.user._id))
            .orderBy('createdAt', 'desc')
            .get();
        const transactions = snap.docs.map(d => ({ _id: d.id, ...d.data() }));
        res.json(transactions);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get wallet balance
// @route   GET /api/wallet/balance
// @access  Private
const getBalance = async (req, res) => {
    try {
        const db = admin.firestore();
        const userRef = db.collection('users').doc(String(req.user._id));
        const userDoc = await userRef.get();
        const balance = userDoc.exists ? Number(userDoc.data().walletBalance || 0) : 0;
        res.json({ balance });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get all transactions (Admin)
// @route   GET /api/wallet/admin/transactions
// @access  Private (Admin)
const getAllTransactions = async (req, res) => {
    try {
        const db = admin.firestore();
        const snap = await db.collection('transactions')
            .orderBy('createdAt', 'desc')
            .limit(100) // Limit to last 100 for performance
            .get();
        const transactions = snap.docs.map(d => ({ _id: d.id, ...d.data() }));
        res.json(transactions);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get specific user wallet details (Admin)
// @route   GET /api/wallet/admin/user/:memberId
// @access  Private (Admin)
const getUserWalletDetails = async (req, res) => {
    const { memberId } = req.params;
    try {
        const db = admin.firestore();
        
        // Find user by memberId
        const userSnap = await db.collection('users').where('memberId', '==', memberId).get();
        
        if (userSnap.empty) {
            return res.status(404).json({ message: 'User not found' });
        }

        const userDoc = userSnap.docs[0];
        const userData = userDoc.data();
        const userId = userDoc.id;

        // Get transactions
        const txSnap = await db.collection('transactions')
            .where('user', '==', userId)
            .orderBy('createdAt', 'desc')
            .get();
            
        const transactions = txSnap.docs.map(d => ({ _id: d.id, ...d.data() }));

        res.json({
            user: {
                _id: userId,
                name: userData.name,
                email: userData.email,
                memberId: userData.memberId,
                walletBalance: userData.walletBalance || 0
            },
            transactions
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    addMoney,
    getTransactions,
    getBalance,
    getAllTransactions,
    getUserWalletDetails
};
