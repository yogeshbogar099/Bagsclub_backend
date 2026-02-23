const admin = require('../config/firebase');

const getStats = async (req, res) => {
    try {
        const db = admin.firestore();
        const docRef = db.collection('stats').doc('default');
        const doc = await docRef.get();
        if (!doc.exists) {
            const defaults = { bagsPrinted: 12500, clientsServed: 450, teamMembers: 25 };
            await docRef.set(defaults);
            return res.json(defaults);
        }
        return res.json(doc.data());
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getStats };
