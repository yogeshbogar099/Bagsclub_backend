const admin = require('../config/firebase');
const bcrypt = require('bcryptjs');
const { generateAccessToken, generateRefreshToken } = require('../utils/generateToken');
const { ROLE_PERMISSIONS, ROLES } = require('../config/permissions');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

// @desc    Firebase Login / Sync
// @route   POST /api/auth/firebase
// @access  Public
const firebaseLogin = async (req, res) => {
    const { token, name } = req.body;

    if (!token) {
        return res.status(400).json({ message: 'No token provided' });
    }

    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        const { email, uid, name: firebaseName, picture } = decodedToken;
        const db = admin.firestore();
        let userDoc;
        const existingSnap = await db.collection('users').where('email', '==', email).limit(1).get();
        if (!existingSnap.empty) {
            userDoc = existingSnap.docs[0];
            const data = userDoc.data();
            if (!data.googleId) {
                await db.collection('users').doc(userDoc.id).set({ googleId: uid }, { merge: true });
            }
        } else {
            // New user registration via Firebase
            const memberId = 'MEM' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000);
            
            // Extract additional data from request body if available
            const { businessName, mobile, country, address, pinCode, gst, reference, services } = req.body;

            const newData = {
                name: name || firebaseName || 'User',
                email,
                googleId: uid,
                role: ROLES.ASSOCIATE_MEMBER,
                memberId,
                walletBalance: 0,
                mobileNumber: mobile || '', // Store mobile number
                businessName: businessName || '',
                country: country || '',
                address: address || '',
                pinCode: pinCode || '',
                gst: gst || '',
                reference: reference || '',
                services: services || {},
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            };
            await db.collection('users').doc(uid).set(newData);
            userDoc = await db.collection('users').doc(uid).get();
        }
        const user = { _id: userDoc.id, ...userDoc.data() };

        if (user.isSuspended) {
            return res.status(403).json({ message: 'Account suspended' });
        }

        generateRefreshToken(res, String(user._id));
        const accessToken = generateAccessToken(String(user._id));
        const capabilities = ROLE_PERMISSIONS[user.role] || [];

        res.json({
            _id: String(user._id),
            name: user.name,
            email: user.email,
            memberId: user.memberId,
            walletBalance: user.walletBalance,
            role: user.role,
            mobileNumber: user.mobileNumber,
            capabilities,
            accessToken
        });

    } catch (error) {
        console.error('Firebase Auth Error:', error.code, error.message);
        if (error.code === 'auth/id-token-expired') {
             return res.status(401).json({ message: 'Token expired', code: error.code });
        }
        if (error.code === 'auth/argument-error') {
             return res.status(400).json({ message: 'Invalid token format', code: error.code });
        }
        res.status(500).json({ message: 'Authentication failed', details: error.message });
    }
};

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
    const { email, password } = req.body;

    const db = admin.firestore();
    const snap = await db.collection('users').where('email', '==', email).limit(1).get();
    if (snap.empty) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }
    const doc = snap.docs[0];
    const user = { _id: doc.id, ...doc.data() };
    if (!user.password || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (user.isSuspended) {
        res.status(403).json({ message: 'Account suspended' });
        return;
    }
    generateRefreshToken(res, String(user._id));
    const accessToken = generateAccessToken(String(user._id));
    const capabilities = ROLE_PERMISSIONS[user.role] || [];
    res.json({
        _id: String(user._id),
        name: user.name,
        email: user.email,
        memberId: user.memberId,
        walletBalance: user.walletBalance,
        role: user.role,
        capabilities,
        accessToken
    });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
    const { name, email, password } = req.body;

    const db = admin.firestore();
    const existing = await db.collection('users').where('email', '==', email).limit(1).get();
    if (!existing.empty) {
        return res.status(400).json({ message: 'User already exists' });
    }

    // Default to ASSOCIATE_MEMBER for self-registration
    const assignedRole = ROLES.ASSOCIATE_MEMBER;
    
    // Generate Member ID (Simple implementation: MEM + Timestamp + Random)
    const memberId = 'MEM' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000);

    const hashed = await bcrypt.hash(password, 10);
    const data = {
        name,
        email,
        password: hashed,
        role: assignedRole,
        memberId,
        walletBalance: 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    };
    const docRef = await db.collection('users').add(data);
    const doc = await docRef.get();
    const user = { _id: docRef.id, ...doc.data() };
    generateRefreshToken(res, String(user._id));
    const accessToken = generateAccessToken(String(user._id));
    const capabilities = ROLE_PERMISSIONS[user.role] || [];
    res.status(201).json({
        _id: String(user._id),
        name: user.name,
        email: user.email,
        memberId: user.memberId,
        walletBalance: user.walletBalance,
        role: user.role,
        capabilities,
        accessToken
    });
};

// @desc    Google Login
// @route   POST /api/auth/google
// @access  Public
const googleLogin = async (req, res) => {
    const { token } = req.body;

    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID, 
        });
        const { name, email, sub: googleId } = ticket.getPayload();
        const db = admin.firestore();
        let userDoc;
        const existingSnap = await db.collection('users').where('email', '==', email).limit(1).get();
        if (!existingSnap.empty) {
            userDoc = existingSnap.docs[0];
            const data = userDoc.data();
            if (!data.googleId) {
                await db.collection('users').doc(userDoc.id).set({ googleId }, { merge: true });
            }
        } else {
            const memberId = 'MEM' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000);
            const newData = {
                name,
                email,
                googleId,
                role: ROLES.ASSOCIATE_MEMBER,
                memberId,
                walletBalance: 0,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            };
            const ref = await db.collection('users').add(newData);
            userDoc = await ref.get();
        }
        const user = { _id: userDoc.id, ...userDoc.data() };
        if (user.isSuspended) {
            return res.status(403).json({ message: 'Account suspended' });
        }

        generateRefreshToken(res, String(user._id));
        const accessToken = generateAccessToken(String(user._id));
        const capabilities = ROLE_PERMISSIONS[user.role] || [];

        res.json({
            _id: String(user._id),
            name: user.name,
            email: user.email,
            memberId: user.memberId,
            walletBalance: user.walletBalance,
            role: user.role,
            capabilities,
            accessToken
        });

    } catch (error) {
        console.error(error);
        res.status(401).json({ message: 'Google authentication failed' });
    }
};

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
// @access  Public
const logoutUser = (req, res) => {
    res.cookie('jwt', '', {
        httpOnly: true,
        expires: new Date(0)
    });
    res.status(200).json({ message: 'Logged out' });
};

// @desc    Get user profile
// @route   GET /api/auth/profile
// @access  Private
const getUserProfile = async (req, res) => {
    const db = admin.firestore();
    const doc = await db.collection('users').doc(String(req.user._id)).get();
    if (!doc.exists) {
        res.status(404).json({ message: 'User not found' });
        return;
    }
    const data = doc.data();
    const capabilities = ROLE_PERMISSIONS[data.role] || [];
    res.json({
        _id: String(doc.id),
        name: data.name,
        email: data.email,
        role: data.role,
        capabilities
    });
};

// @desc    Refresh Access Token
// @route   POST /api/auth/refresh
// @access  Public (Cookie based)
const refreshToken = async (req, res) => {
    const token = req.cookies.jwt;

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
        const db = admin.firestore();
        const doc = await db.collection('users').doc(String(decoded.id)).get();
        if (!doc.exists) {
            return res.status(401).json({ message: 'Not authorized, user not found' });
        }
        const user = { _id: String(doc.id), ...doc.data() };
        if (user.isSuspended) {
            return res.status(403).json({ message: 'Account suspended' });
        }

        const accessToken = generateAccessToken(String(user._id));
        const capabilities = ROLE_PERMISSIONS[user.role] || [];

        res.json({
            accessToken,
             _id: String(user._id),
            name: user.name,
            email: user.email,
            memberId: user.memberId,
            walletBalance: user.walletBalance,
            role: user.role,
            capabilities
        });

    } catch (error) {
        return res.status(401).json({ message: 'Not authorized, token failed' });
    }
};


module.exports = {
    loginUser,
    registerUser,
    googleLogin,
    firebaseLogin, // Export new controller
    logoutUser,
    getUserProfile,
    refreshToken
};
