const admin = require('../config/firebase');

const submitContact = async (req, res) => {
    const { name, email, message } = req.body;
    try {
        const db = admin.firestore();
        const data = {
            name,
            email,
            message,
            status: 'new',
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        };
        const docRef = await db.collection('contacts').add(data);
        const doc = await docRef.get();
        res.status(201).json({ _id: docRef.id, ...doc.data() });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = { submitContact };
