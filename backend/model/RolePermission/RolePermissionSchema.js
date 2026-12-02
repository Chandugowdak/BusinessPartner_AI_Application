const mongoose = require('mongoose');

const FEATURE_KEYS = [
    'home',
    'jobs',
    'findPartners',
    'connections',
    'requests',
    'emailHistory',
    'emailConfiguration',
    'emailScheduler',
];

const featurePermissions = Object.fromEntries(
    FEATURE_KEYS.map((key) => [key, { type: Boolean, default: false }]),
);
const featurePermissionsSchema = new mongoose.Schema(featurePermissions, { _id: false });

const rolePermissionSchema = new mongoose.Schema({
    _id: { type: String, enum: ['user'], default: 'user' },
    permissions: { type: featurePermissionsSchema, default: () => ({}) },
});

module.exports = {
    RolePermission: mongoose.models.RolePermission || mongoose.model('RolePermission', rolePermissionSchema),
    FEATURE_KEYS,
};
