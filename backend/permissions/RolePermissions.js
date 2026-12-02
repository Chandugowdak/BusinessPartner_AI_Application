const { RolePermission, FEATURE_KEYS } = require('../model/RolePermission/RolePermissionSchema');

const DEFAULT_USER_ROLE_PERMISSIONS = Object.fromEntries(FEATURE_KEYS.map((key) => [key, false]));
const ADMIN_PERMISSIONS = Object.fromEntries(FEATURE_KEYS.map((key) => [key, true]));

const getUserRolePermissions = async () => {
    const role = await RolePermission.findById('user').select('permissions').lean();
    return { ...DEFAULT_USER_ROLE_PERMISSIONS, ...(role?.permissions || {}) };
};

const getEffectivePermissions = async (user) =>
    user.accountRole === 'admin' ? ADMIN_PERMISSIONS : getUserRolePermissions();

module.exports = { FEATURE_KEYS, getUserRolePermissions, getEffectivePermissions };
