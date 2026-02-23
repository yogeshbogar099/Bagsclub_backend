const jwt = require('jsonwebtoken');
const admin = require('../config/firebase');
const { ROLE_PERMISSIONS } = require('../config/permissions');

const protect = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const db = admin.firestore();
            const userDoc = await db.collection('users').doc(String(decoded.id)).get();
            if (userDoc.exists) {
                req.user = { _id: String(decoded.id), ...userDoc.data() };
            }

            if (!req.user) {
                res.status(401);
                throw new Error('Not authorized, user not found');
            }

            if (req.user.isSuspended) {
                res.status(403);
                throw new Error('Account suspended');
            }

            req.user.capabilities = ROLE_PERMISSIONS[req.user.role] || [];

            next();
        } catch (error) {
            console.error(error);
            res.status(401).json({ message: 'Not authorized, token failed' });
        }
    } else {
        res.status(401).json({ message: 'Not authorized, no token' });
    }
};

const checkCapability = (capability) => {
    return (req, res, next) => {
        if (req.user && req.user.capabilities.includes(capability)) {
            next();
        } else {
            res.status(403).json({ message: 'Not authorized, missing capability' });
        }
    };
};

module.exports = { protect, checkCapability };
