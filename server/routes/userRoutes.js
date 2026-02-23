const express = require('express');
const router = express.Router();
const { getAllUsers, updateUserRole } = require('../controllers/userController');
const { protect, checkCapability } = require('../middleware/authMiddleware');
const { PERMISSIONS } = require('../config/permissions');

router.get('/', protect, checkCapability(PERMISSIONS.MANAGE_USERS), getAllUsers);
router.put('/:id/role', protect, checkCapability(PERMISSIONS.MANAGE_ROLES), updateUserRole);

module.exports = router;
