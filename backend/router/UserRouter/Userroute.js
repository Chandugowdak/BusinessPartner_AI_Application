const {UserLogin , UserRegister, GetCurrentUser, GetAdminBootstrapStatus, ForgotPassword, ResetPassword } = require('../../Controller/UserController/UserController');
const express = require('express');
const userRoute = express.Router();
const {HandleUserUpdate, ListUsers} = require('../../Controller/UserController/UserCrudOperation');
const authenticateToken = require('../../MiddleWare/Auth');
const { requireAdmin, requireFeature } = require('../../MiddleWare/Permissions');
const { listManagedUsers, getRolePermissions, updateRolePermissions, createManagedAdmin, deleteManagedUser } = require('../../Controller/UserController/RolePermissionController');


userRoute.post('/login' , UserLogin);
userRoute.post('/register' , UserRegister);
userRoute.post('/forgot-password', ForgotPassword);
userRoute.post('/reset-password', ResetPassword);
userRoute.get('/admin-bootstrap-status', GetAdminBootstrapStatus);
userRoute.get('/me', authenticateToken, GetCurrentUser);
userRoute.get('/users', authenticateToken, requireFeature('findPartners'), ListUsers);
userRoute.put('/update/:userId', authenticateToken, HandleUserUpdate);
userRoute.get('/admin/users', authenticateToken, requireAdmin, listManagedUsers);
userRoute.get('/admin/role-permissions', authenticateToken, requireAdmin, getRolePermissions);
userRoute.post('/admin/users', authenticateToken, requireAdmin, createManagedAdmin);
userRoute.delete('/admin/users/:userId', authenticateToken, requireAdmin, deleteManagedUser);
userRoute.put('/admin/role-permissions', authenticateToken, requireAdmin, updateRolePermissions);

module.exports = userRoute; 