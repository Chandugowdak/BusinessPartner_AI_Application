const User = require('../../model/User/UserSchema.js');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { getEffectivePermissions } = require('../../permissions/RolePermissions');

const PUBLIC_USER_FIELDS = '_id name email phone linkedInUrl xUrl professionalField role location experienceYears goals availability photoUrl governmentIdType governmentIdLast4 verificationStatus';
const AUTH_USER_FIELDS = `${PUBLIC_USER_FIELDS} accountRole`;
const normalizeUrl = (value) => value?.trim().replace(/\/$/, '').toLowerCase();
const normalizePhone = (value) => value?.replace(/[\s()-]/g, '');
const isValidPhone = (value) => !value || /^\+?[0-9]{10,15}$/.test(value);
const hashGovernmentId = (value) => crypto.createHash('sha256').update(value.trim().toUpperCase()).digest('hex');
let firstAdminBootstrapIndex;
const ensureFirstAdminBootstrapIndex = () => {
    if (!firstAdminBootstrapIndex) {
        firstAdminBootstrapIndex = User.collection.createIndex(
            { firstAdminBootstrap: 1 },
            {
                unique: true,
                partialFilterExpression: { firstAdminBootstrap: true },
                name: 'unique_first_admin_bootstrap',
            },
        ).catch((error) => {
            firstAdminBootstrapIndex = null;
            throw error;
        });
    }
    return firstAdminBootstrapIndex;
};
const getPublicUser = (user, includeAccess = false, permissions = {}) => ({
    ...Object.fromEntries(PUBLIC_USER_FIELDS.split(' ').filter(Boolean).map((field) => [field, user[field]])),
    ...(includeAccess ? { accountRole: user.accountRole, permissions } : {}),
    profileCompletion: user.getProfileCompletion(),
});

const createPasswordResetHash = (token) => crypto.createHash('sha256').update(token).digest('hex');

const ForgotPassword = async (req, res) => {
    const email = req.body.email?.trim().toLowerCase();
    const genericMessage = 'If an account exists for that email, a password reset link has been sent.';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    try {
        const user = await User.findOne({ email }).select('+passwordResetHash +passwordResetExpires');
        if (user) {
            const resetToken = crypto.randomBytes(32).toString('hex');
            user.passwordResetHash = createPasswordResetHash(resetToken);
            user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
            await user.save();

            const settingsConfigured = ['MAIL_HOST', 'MAIL_PORT', 'MAIL_USER', 'MAIL_PASS', 'MAIL_FROM'].every((key) => process.env[key]?.trim());
            if (settingsConfigured) {
                const nodemailer = require('nodemailer');
                const transporter = nodemailer.createTransport({
                    host: process.env.MAIL_HOST,
                    port: Number(process.env.MAIL_PORT),
                    secure: process.env.MAIL_SECURE === 'true',
                    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS?.replace(/\s/g, '') },
                });
                const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
                await transporter.sendMail({
                    from: process.env.MAIL_FROM,
                    to: user.email,
                    subject: 'Reset your BizMatch password',
                    text: `Reset your password within 30 minutes: ${appUrl}/reset-password?token=${resetToken}`,
                    html: `<p>Reset your BizMatch password within 30 minutes.</p><p><a href="${appUrl}/reset-password?token=${resetToken}">Reset password</a></p>`,
                });
            } else {
                console.warn('Password reset requested, but SMTP settings are not configured.');
            }
        }
        return res.status(200).json({ message: genericMessage });
    } catch (err) {
        console.error('Password reset request failed:', err);
        return res.status(500).json({ message: 'Password reset could not be processed. Please try again.' });
    }
};

const ResetPassword = async (req, res) => {
    const token = req.body.token?.trim();
    const password = req.body.password;
    if (!token) return res.status(400).json({ message: 'The password reset link is invalid.' });
    if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }
    try {
        const resetHash = createPasswordResetHash(token);
        const user = await User.findOne({
            passwordResetHash: resetHash,
            passwordResetExpires: { $gt: new Date() },
        }).select('+passwordResetHash +passwordResetExpires');
        if (!user) return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });
        user.password = await bcrypt.hash(password, 10);
        user.passwordResetHash = undefined;
        user.passwordResetExpires = undefined;
        await user.save();
        return res.status(200).json({ message: 'Password updated successfully. You can now sign in.' });
    } catch (err) {
        return res.status(500).json({ message: 'Password could not be reset. Please try again.' });
    }
};


const UserLogin = async (req, res) => {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const requestedAccountRole = req.body.accountRole;
    if (requestedAccountRole !== undefined && !['user', 'admin'].includes(requestedAccountRole)) {
        return res.status(400).json({ message: 'Choose a valid account type.' });
    }
    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const isHashMatch = await bcrypt.compare(password, user.password).catch(() => false);
        const isLegacyPasswordMatch = !isHashMatch && user.password === password;

        if (!isHashMatch && !isLegacyPasswordMatch) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        if (requestedAccountRole && user.accountRole !== requestedAccountRole) {
            return res.status(403).json({ message: `This account is not registered as ${requestedAccountRole === 'admin' ? 'an administrator' : 'a user'}.` });
        }

        if (isLegacyPasswordMatch) {
            user.password = await bcrypt.hash(password, 10);
            await user.save();
        }

        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
        const permissions = await getEffectivePermissions(user);
        return res.status(200).json({
            message: "Login successful",
            token,
            user: getPublicUser(user, true, permissions),
        });
    }
    catch (err) {
        return res.status(500).json({ message: "Internal server error", error: err.message });
    }
};

const GetCurrentUser = async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select(AUTH_USER_FIELDS);
        if (!user) return res.status(404).json({ message: 'User not found' });
        const permissions = await getEffectivePermissions(user);
        return res.status(200).json({ user: getPublicUser(user, true, permissions) });
    } catch (err) {
        return res.status(500).json({ message: 'Could not load your account', error: err.message });
    }
};

const GetAdminBootstrapStatus = async (req, res) => {
    try {
        await ensureFirstAdminBootstrapIndex();
        const adminExists = await User.exists({ accountRole: 'admin' });
        return res.status(200).json({ canRegisterAdmin: !adminExists });
    } catch (err) {
        return res.status(500).json({ message: 'Could not verify administrator registration status', error: err.message });
    }
};

const UserRegister = async (req, res) => {
    const {
        name,
        email,
        password,
        confirmPassword,
        accountRole = 'user',
    } = req.body;
    if (!['user', 'admin'].includes(accountRole)) {
        return res.status(400).json({ message: 'Choose a valid account type.' });
    }
    try {
        if (typeof password !== 'string' || password.length < (accountRole === 'admin' ? 12 : 8)) {
            return res.status(400).json({
                message: accountRole === 'admin'
                    ? 'Administrator passwords must contain at least 12 characters.'
                    : 'Passwords must contain at least 8 characters.',
            });
        }
        if (password !== confirmPassword) {
            return res.status(400).json({ message: "Passwords do not match" });
        }

        const normalizedEmail = email?.trim().toLowerCase();
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }

        if (accountRole === 'admin') {
            await ensureFirstAdminBootstrapIndex();
            const adminExists = await User.exists({ accountRole: 'admin' });
            if (adminExists) {
                return res.status(403).json({
                    message: 'An administrator already exists. Only an existing administrator can create additional administrator accounts.',
                });
            }
        }

        const hashPassword = await bcrypt.hash(password,10);

        const newUser = new User({
            name: name?.trim(),
            email: normalizedEmail,
            password: hashPassword,
            accountRole,
            ...(accountRole === 'admin' ? { firstAdminBootstrap: true } : {}),
        });
        await newUser.save();

        return res.status(201).json({
            message: "User registered successfully",
            user: {
                name: newUser.name,
                email: newUser.email,
            },
        });
    }
    catch (err) {
        if (err.code === 11000 && err.keyPattern?.firstAdminBootstrap) {
            return res.status(403).json({
                message: 'An administrator already exists. Only an existing administrator can create additional administrator accounts.',
            });
        }
        if (err.code === 11000 && err.keyPattern?.email) {
            return res.status(409).json({ message: 'An account already uses that email address.' });
        }
        return res.status(500).json({ message: "Internal server error", error: err.message });
    }
};


module.exports = { UserLogin, UserRegister, GetCurrentUser, GetAdminBootstrapStatus, ForgotPassword, ResetPassword, getPublicUser, hashGovernmentId, normalizePhone, normalizeUrl, isValidPhone, PUBLIC_USER_FIELDS, AUTH_USER_FIELDS };