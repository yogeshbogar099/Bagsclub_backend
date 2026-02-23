const express = require('express');
const router = express.Router();
const {
    loginUser,
    registerUser,
    googleLogin,
    firebaseLogin,
    logoutUser,
    getUserProfile,
    refreshToken
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/google', googleLogin);
router.post('/firebase', firebaseLogin);
router.post('/logout', logoutUser);
router.post('/refresh', refreshToken);
router.get('/profile', protect, getUserProfile);

module.exports = router;
