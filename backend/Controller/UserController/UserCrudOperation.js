const User = require('../../model/User/UserSchema.js');
const { getPublicUser, hashGovernmentId, normalizePhone, normalizeUrl, isValidPhone, PUBLIC_USER_FIELDS, AUTH_USER_FIELDS } = require('./UserController');

const HandleUserUpdate = async(req,res)=>{
    const { userId } = req.params;
    const { name, email, phone, linkedInUrl, xUrl, professionalField, role, location, experienceYears, goals, availability, governmentIdType, governmentId, photoUrl } = req.body;
    try{
         if (String(req.user.userId) !== String(userId)) {
          return res.status(403).json({ message: 'You can only update your own profile' });
         }
       const VerifyExistUser = await User.findById(userId);
       if(!VerifyExistUser){
        return res.status(404).json({ message: 'User not found' });
       }
    const normalizedName = name?.trim();
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedName) return res.status(400).json({ message: 'Full name is required.' });
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!role?.trim()) return res.status(400).json({ message: 'Choose a role for your profile.' });

    const updates = {
        name: normalizedName,
        email: normalizedEmail,
        phone: normalizePhone(phone),
        linkedInUrl: normalizeUrl(linkedInUrl),
        xUrl: normalizeUrl(xUrl),
        professionalField: professionalField?.trim(),
        role: role?.trim(),
        location: typeof location === 'string' ? location.trim() : '',
        goals: typeof goals === 'string' ? goals.trim() : '',
    };

    if (location !== undefined && (typeof location !== 'string' || location.length > 120)) {
        return res.status(400).json({ message: 'Location must be 120 characters or fewer.' });
    }
    if (goals !== undefined && (typeof goals !== 'string' || goals.length > 1000)) {
        return res.status(400).json({ message: 'Goals must be 1000 characters or fewer.' });
    }
    if (experienceYears !== undefined && experienceYears !== null && experienceYears !== '' &&
        (!Number.isInteger(Number(experienceYears)) || Number(experienceYears) < 0 || Number(experienceYears) > 60)) {
        return res.status(400).json({ message: 'Experience must be a whole number between 0 and 60 years.' });
    }
    updates.experienceYears = experienceYears === '' || experienceYears === undefined ? null : experienceYears;
    if (availability !== undefined && availability !== null && availability !== '' &&
        !['open', 'selective', 'unavailable'].includes(availability)) {
        return res.status(400).json({ message: 'Choose a valid availability option.' });
    }
    updates.availability = availability || null;

    if (photoUrl !== undefined) {
        if (typeof photoUrl !== 'string') {
            return res.status(400).json({ message: 'Enter a valid HTTP or HTTPS photo URL.' });
        }
        const normalizedPhotoUrl = photoUrl.trim();
        if (normalizedPhotoUrl) {
            try {
                const parsedPhotoUrl = new URL(normalizedPhotoUrl);
                if (!['http:', 'https:'].includes(parsedPhotoUrl.protocol) || !parsedPhotoUrl.hostname || normalizedPhotoUrl.length > 2048) {
                    return res.status(400).json({ message: 'Enter a valid HTTP or HTTPS photo URL up to 2048 characters.' });
                }
            } catch {
                return res.status(400).json({ message: 'Enter a valid HTTP or HTTPS photo URL up to 2048 characters.' });
            }
        }
        updates.photoUrl = normalizedPhotoUrl;
    }

    if (!isValidPhone(updates.phone)) {
        return res.status(400).json({ message: 'Enter a valid phone number with 10 to 15 digits.' });
    }

    if (governmentId !== undefined && governmentId.trim() !== '') {
        if (!['aadhaar', 'pan', 'other'].includes(governmentIdType)) {
            return res.status(400).json({ message: 'Choose Aadhaar, PAN, or another ID type.' });
        }
        const normalizedId = governmentId?.trim().toUpperCase();
        const validId = governmentIdType === 'aadhaar'
            ? /^\d{12}$/.test(normalizedId)
            : governmentIdType === 'pan'
                ? /^[A-Z]{5}\d{4}[A-Z]$/.test(normalizedId)
                : /^[A-Z0-9-]{5,30}$/.test(normalizedId);
        if (!validId) {
            return res.status(400).json({ message: `Enter a valid ${governmentIdType} number.` });
        }
        updates.governmentIdType = governmentIdType;
        updates.governmentIdLast4 = normalizedId.slice(-4);
        updates.governmentIdHash = hashGovernmentId(normalizedId);
        updates.verificationStatus = 'pending';
    }

    const UpdateUser = await User.findByIdAndUpdate(userId,updates,{new:true, runValidators:true}).select(AUTH_USER_FIELDS);
       if(!UpdateUser){
        return res.status(400).json({ message: 'Failed to update user' });
       }else{
        res.status(200).json({ message: 'Profile updated. Identity verification is pending review.', user: getPublicUser(UpdateUser, true) });
       } 
    }
    catch(err){
        if (err.code === 11000) {
            const duplicateField = Object.keys(err.keyPattern || {})[0];
            const labels = { email: 'email address', phone: 'phone number', linkedInUrl: 'LinkedIn profile', xUrl: 'X profile', governmentIdHash: 'government ID' };
            return res.status(409).json({ message: `That ${labels[duplicateField] || 'profile detail'} is already linked to another account.` });
        }
        if (err.name === 'ValidationError') {
            const validationMessage = Object.values(err.errors).map((item) => item.message).join(' ');
            return res.status(400).json({ message: validationMessage || 'Please check your profile details.' });
        }
        res.status(500).json({ message: 'Error updating user', error: err.message });
    }
}

const ListUsers = async (req, res) => {
    try {
        const search = req.query.search?.trim();
        const role = req.query.role?.trim();
        const location = req.query.location?.trim();
        const professionalField = req.query.professionalField?.trim();
        const goals = req.query.goals?.trim();
        const experience = req.query.experience?.trim();
        const availability = req.query.availability?.trim();
        const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 6));
        const filters = { accountRole: { $ne: 'admin' }, _id: { $ne: req.user.userId } };
        if (search) {
            const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filters.$or = [
                { name: { $regex: escapedSearch, $options: 'i' } },
                { role: { $regex: escapedSearch, $options: 'i' } },
                { professionalField: { $regex: escapedSearch, $options: 'i' } },
                { location: { $regex: escapedSearch, $options: 'i' } },
                { goals: { $regex: escapedSearch, $options: 'i' } },
            ];
        }
        if (role) filters.role = role;
        const addTextFilter = (field, value) => {
            if (value) {
                const escapedValue = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                filters[field] = { $regex: escapedValue, $options: 'i' };
            }
        };
        addTextFilter('location', location);
        addTextFilter('professionalField', professionalField);
        addTextFilter('goals', goals);
        const experienceRanges = {
            '0-2': { $gte: 0, $lte: 2 },
            '3-5': { $gte: 3, $lte: 5 },
            '6-10': { $gte: 6, $lte: 10 },
            '10+': { $gte: 11 },
        };
        if (experience && !experienceRanges[experience]) {
            return res.status(400).json({ message: 'Choose a valid experience range.' });
        }
        if (experience) filters.experienceYears = experienceRanges[experience];
        if (availability) {
            if (!['open', 'selective', 'unavailable'].includes(availability)) {
                return res.status(400).json({ message: 'Choose a valid availability option.' });
            }
            filters.availability = availability;
        }
        const total = await User.countDocuments(filters);
        const totalPages = Math.ceil(total / pageSize);
        const page = totalPages ? Math.min(requestedPage, totalPages) : 1;
        const users = await User.find(filters).select(PUBLIC_USER_FIELDS).sort({ name: 1 }).skip((page - 1) * pageSize).limit(pageSize);
        res.status(200).json({
            users: users.map(getPublicUser),
            pagination: { page, pageSize, total, totalPages },
        });
    } catch (err) {
        res.status(500).json({ message: 'Could not load partners', error: err.message });
    }
};

module.exports = { HandleUserUpdate, ListUsers };