const mongoose = require('mongoose');

const optionalUnique = { unique: true, sparse: true };

const UserSchema = new mongoose.Schema({
    name:{
        type:String,
        required:true,
    },
    email:{
        type:String,
        required:true,
        unique:true,
    },
    password:{
        type:String,
        required:true,
    },
    confirmPassword:{
        type:String,
        
    },
    phone: { type: String, ...optionalUnique },
    linkedInUrl: { type: String, ...optionalUnique },
    xUrl: { type: String, ...optionalUnique },
    professionalField: { type: String, trim: true },
    role: { type: String, trim: true, maxlength: 80 },
    location: { type: String, trim: true, maxlength: 120 },
    experienceYears: { type: Number, min: 0, max: 60 },
    goals: { type: String, trim: true, maxlength: 1000 },
    availability: { type: String, enum: ['open', 'selective', 'unavailable', null], default: null },
    accountRole: { type: String, enum: ['user', 'admin'], default: 'user' },
    firstAdminBootstrap: { type: Boolean, select: false },
    photoUrl: { type: String, trim: true },
    governmentIdType: { type: String, enum: ['aadhaar', 'pan', 'other'] },
    governmentIdLast4: { type: String },
    governmentIdHash: { type: String, ...optionalUnique, select: false },
    verificationStatus: { type: String, enum: ['not_started', 'pending', 'verified', 'rejected'], default: 'not_started' },
    passwordResetHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
});

UserSchema.index(
    { firstAdminBootstrap: 1 },
    {
        unique: true,
        partialFilterExpression: { firstAdminBootstrap: true },
        name: 'unique_first_admin_bootstrap',
    },
);

UserSchema.methods.getProfileCompletion = function getProfileCompletion() {
    const checks = [
        [this.name, 10], [this.email, 10], [this.phone, 15],
        [this.professionalField, 20],
        [this.governmentIdLast4 && this.verificationStatus !== 'rejected', 25],
        [this.linkedInUrl, 10], [this.xUrl, 10],
    ];
    return checks.reduce((total, [value, weight]) => total + (value ? weight : 0), 0);
};

module.exports = mongoose.model('User',UserSchema);