const admin = require('../config/firebase');
const { ROLES } = require('../config/permissions');

// @desc    Get all users (Admin)
// @route   GET /api/users
// @access  Private (Admin)
const getAllUsers = async (req, res) => {
    try {
        const db = admin.firestore();
        const snap = await db.collection('users').get();
        const users = snap.docs.map(doc => {
            const data = doc.data();
            return {
                _id: doc.id,
                name: data.name,
                email: data.email,
                memberId: data.memberId,
                walletBalance: data.walletBalance || 0,
                role: data.role
            };
        });
        res.json(users);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Update user role (Super Admin)
// @route   PUT /api/users/:id/role
// @access  Private (Super Admin)
const updateUserRole = async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!Object.values(ROLES).includes(role)) {
        return res.status(400).json({ message: 'Invalid role' });
    }

    try {
        const db = admin.firestore();
        const userRef = db.collection('users').doc(id);
        const doc = await userRef.get();

        if (!doc.exists) {
            return res.status(404).json({ message: 'User not found' });
        }

        await userRef.update({ role });
        
        const updatedDoc = await userRef.get();
        const data = updatedDoc.data();

        res.json({
            _id: updatedDoc.id,
            name: data.name,
            email: data.email,
            memberId: data.memberId,
            walletBalance: data.walletBalance,
            role: data.role
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    getAllUsers,
    updateUserRole
};
