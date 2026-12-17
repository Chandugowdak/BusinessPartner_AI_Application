const User = require('../../model/User/UserSchema');
const { RolePermission } = require('../../model/RolePermission/RolePermissionSchema');
const Connection = require('../../model/Connection/ConnectionSchema');
const Message = require('../../model/Message/MessageSchema');
const Notification = require('../../model/Notification/NotificationSchema');
const EmailHistory = require('../../model/Email/EmailHistorySchema');
const EmailSchedule = require('../../model/Email/EmailScheduleSchema');
const EmailTemplate = require('../../model/Email/EmailTemplateSchema');
const Contact = require('../../model/Contact/ContactSchema');
const Report = require('../../model/Report/ReportSchema');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { getPublicUser, AUTH_USER_FIELDS } = require('./UserController');
const { FEATURE_KEYS, getUserRolePermissions, getEffectivePermissions } = require('../../permissions/RolePermissions');

const listManagedUsers = async (req, res) => {
    try {
        const users = await User.find({ accountRole: { $ne: 'admin' } })
            .select(AUTH_USER_FIELDS)
            .sort({ name: 1 });
        return res.status(200).json({ users: users.map((user) => getPublicUser(user)) });
    } catch (err) {
        return res.status(500).json({ message: 'Could not load users', error: err.message });
    }
};

const getRolePermissions = async (req, res) => {
    try {
        return res.status(200).json({ permissions: await getUserRolePermissions() });
    } catch (err) {
        return res.status(500).json({ message: 'Could not load User role permissions', error: err.message });
    }
};

const updateRolePermissions = async (req, res) => {
    const { permissions } = req.body;

    if (!permissions || typeof permissions !== 'object' || Array.isArray(permissions)) {
        return res.status(400).json({ message: 'Provide a permissions object.' });
    }
    if (Object.keys(permissions).some((key) => !FEATURE_KEYS.includes(key))
        || FEATURE_KEYS.some((key) => typeof permissions[key] !== 'boolean')) {
        return res.status(400).json({ message: 'Provide a boolean permission for every available feature.' });
    }

    try {
        const role = await RolePermission.findByIdAndUpdate(
            'user',
            { $set: { permissions } },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
        ).select('permissions');
        return res.status(200).json({ message: 'User role permissions updated.', permissions: role.permissions });
    } catch (err) {
        return res.status(500).json({ message: 'Could not update permissions', error: err.message });
    }
};

const createManagedAdmin = async (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const { password, confirmPassword } = req.body;

    if (!name) return res.status(400).json({ message: 'Full name is required.' });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 12) {
        return res.status(400).json({ message: 'Administrator passwords must contain at least 12 characters.' });
    }
    if (password !== confirmPassword) {
        return res.status(400).json({ message: 'Passwords do not match.' });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 12);
        const user = await User.create({ name, email, password: passwordHash, accountRole: 'admin' });
        return res.status(201).json({
            message: 'Administrator account created.',
            user: getPublicUser(user, true, await getEffectivePermissions(user)),
        });
    } catch (err) {
        if (err.code === 11000 && err.keyPattern?.email) {
            return res.status(409).json({ message: 'An account already uses that email address.' });
        }
        if (err.name === 'ValidationError') {
            const validationMessage = Object.values(err.errors).map((item) => item.message).join(' ');
            return res.status(400).json({ message: validationMessage || 'Please check the account details.' });
        }
        return res.status(500).json({ message: 'Could not create administrator account', error: err.message });
    }
};

const deleteManagedUser = async (req, res) => {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
        return res.status(400).json({ message: 'Provide a valid user ID.' });
    }

    try {
        const user = await User.findOne({ _id: userId, accountRole: { $ne: 'admin' } }).select('_id');
        if (!user) return res.status(404).json({ message: 'Standard user not found.' });

        const connectionFilter = { $or: [{ requester: user._id }, { recipient: user._id }] };
        const connections = await Connection.find(connectionFilter).select('_id');
        const connectionIds = connections.map(({ _id }) => _id);

        await Promise.all([
            Message.deleteMany({
                $or: [
                    { sender: user._id },
                    { recipient: user._id },
                    { connection: { $in: connectionIds } },
                ],
            }),
            Notification.deleteMany({
                $or: [
                    { recipient: user._id },
                    { actor: user._id },
                    { connection: { $in: connectionIds } },
                ],
            }),
            EmailHistory.deleteMany({ owner: user._id }),
            EmailSchedule.deleteMany({ owner: user._id }),
            EmailTemplate.deleteMany({ owner: user._id }),
            Contact.updateMany({ user: user._id }, { $set: { user: null } }),
            Report.updateMany({ user: user._id }, { $set: { user: null } }),
        ]);
        await Connection.deleteMany(connectionFilter);

        const deletedUser = await User.findOneAndDelete({ _id: user._id, accountRole: { $ne: 'admin' } });
        if (!deletedUser) return res.status(404).json({ message: 'Standard user not found.' });
        return res.status(200).json({ message: 'User account and related data deleted.' });
    } catch (err) {
        return res.status(500).json({ message: 'Could not delete user account and related data', error: err.message });
    }
};

module.exports = { listManagedUsers, getRolePermissions, updateRolePermissions, createManagedAdmin, deleteManagedUser };
