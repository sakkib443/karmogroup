import { Schema, model } from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import config from '../../config';
import { IUser, IUserMethods, UserModel } from './user.interface';
import { ROLES } from '../../constants/roles';

const shippingAddressSchema = new Schema({
    label: { type: String, default: 'Home' },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    area: { type: String, default: '' },
    city: { type: String, required: true },
    postalCode: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
}, { _id: true });

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
    {
        // ── Basic Info ──────────────────────────────
        email: {
            type: String, required: [true, 'Email is required'], unique: true,
            lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
        },
        password: {
            type: String, required: [true, 'Password is required'],
            minlength: [6, 'Password must be at least 6 characters'], select: false,
        },
        firstName: { type: String, required: [true, 'First name is required'], trim: true, maxlength: 50 },
        lastName: { type: String, required: [true, 'Last name is required'], trim: true, maxlength: 50 },
        phone: { type: String, trim: true, default: '' },
        avatar: { type: String, default: '' },
        coverImage: { type: String, default: '' },   // the wide photo behind My profile's header

        // ── Role & Status ────────────────────────────
        role: {
            type: String,
            enum: { values: [...ROLES], message: '{VALUE} is not a valid role' },
            default: 'user',
        },
        permissions: { type: [String], default: [] },
        // Factory staff: the divisions whose orders they see and scan (empty = all).
        divisions: { type: [String], default: [] },
        status: {
            type: String,
            enum: { values: ['active', 'blocked', 'pending'], message: '{VALUE} is not a valid status' },
            default: 'active',
        },
        isEmailVerified: { type: Boolean, default: false },
        isDeleted: { type: Boolean, default: false },
        // Staff: the last successful password sign-in (shown on admin → Staff).
        lastLoginAt: { type: Date },

        // ── Shipping Addresses ───────────────────────
        shippingAddresses: { type: [shippingAddressSchema], default: [] },

        // ── Wishlist ─────────────────────────────────
        wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],

        // ── Stats ────────────────────────────────────
        totalOrders: { type: Number, default: 0 },
        totalSpent: { type: Number, default: 0 },

        // ── Customer terms (set by an admin) ─────────
        loyaltyPoints: { type: Number, default: 0, min: 0 },
        defaultDiscount: { type: Number, default: 0, min: 0, max: 100 },

        // ── Password Reset ───────────────────────────
        passwordResetToken: String,
        passwordResetExpires: Date,
        passwordChangedAt: Date,

        // ── Email Verification ───────────────────────
        emailVerificationToken: { type: String, select: false },
        emailVerificationExpires: Date,

        // ── Email OTP ────────────────────────────────
        otpCode: { type: String, select: false },
        otpExpires: Date,
        otpPurpose: String,
    },
    {
        timestamps: true,
        toJSON: {
            virtuals: true,
            transform: function (doc, ret) {
                delete ret.password;
                delete ret.__v;
                return ret;
            },
        },
    }
);

// ── Indexes ──────────────────────────────────────
userSchema.index({ email: 1 });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ phone: 1 });

// ── Virtuals ─────────────────────────────────────
userSchema.virtual('fullName').get(function () {
    return `${this.firstName} ${this.lastName}`;
});

// ── scrypt (guest accounts): "scrypt$N$salt$hash" ─
const SCRYPT_N = 16384;
const scryptKey = (password: string, salt: Buffer, N: number): Promise<Buffer> =>
    new Promise((resolve, reject) => crypto.scrypt(password, salt, 32, { N }, (e, key) => (e ? reject(e) : resolve(key))));
async function scryptHash(password: string): Promise<string> {
    const salt = crypto.randomBytes(16);
    return `scrypt$${SCRYPT_N}$${salt.toString('base64')}$${(await scryptKey(password, salt, SCRYPT_N)).toString('base64')}`;
}
async function scryptMatches(password: string, stored: string): Promise<boolean> {
    const [, n, salt, hash] = stored.split('$');
    const N = Number(n);
    if (!hash || !Number.isInteger(N) || N < 1024 || N > 1048576) return false;
    const want = Buffer.from(hash, 'base64');
    const got = await scryptKey(password, Buffer.from(salt, 'base64'), N).catch(() => null);
    return !!got && got.length === want.length && crypto.timingSafeEqual(got, want);
}

// ── Pre-save: Hash password ───────────────────────
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    // bcryptjs works on the main thread: a quarter of a second per password, during which
    // nobody else's request moves. A guest's account, made while they wait for their order,
    // is hashed with scrypt instead, which Node runs on its worker threads.
    this.password = (this as any).$locals?.quickHash
        ? await scryptHash(this.password)
        : await bcrypt.hash(this.password, config.bcrypt_salt_rounds);
    if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
    next();
});

// ── Pre-find: Exclude deleted ─────────────────────
userSchema.pre('find', function (next) {
    this.find({ isDeleted: { $ne: true } });
    next();
});
userSchema.pre('findOne', function (next) {
    this.find({ isDeleted: { $ne: true } });
    next();
});

// ── Instance Methods ──────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
    if (String(this.password).startsWith('scrypt$')) return scryptMatches(String(candidatePassword), this.password);
    return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isPasswordChangedAfterJwtIssued = function (jwtTimestamp: number): boolean {
    if (this.passwordChangedAt) {
        const changedTimestamp = Math.floor(this.passwordChangedAt.getTime() / 1000);
        return jwtTimestamp < changedTimestamp;
    }
    return false;
};

// ── Static Methods ────────────────────────────────
userSchema.statics.findByEmail = async function (email: string) {
    return await this.findOne({ email }).select('+password');
};

userSchema.statics.isUserExists = async function (email: string) {
    const user = await this.findOne({ email });
    return !!user;
};

export const User = model<IUser, UserModel>('User', userSchema);
