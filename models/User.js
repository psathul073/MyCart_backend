import mongoose from "mongoose";

const addressSchema = new mongoose.Schema({
    name: { type: String },
    address: { type: String },
    city: { type: String },
    state: { type: String },
    pinCode: { type: String },
    country: { type: String },
    phone: { type: String },
    email: { type: String },
});

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, "Name is required"],
        trim: true,
        minlength: 2,
        maxlength: 100,
    },
    email: {
        type: String,
        required: [true, "Email is required"],
        unique: true,
        lowercase: true,
        trim: true,
    },
    password: {
        type: String,
        required: [true, "Password is required"],
        select: false, // do not return by default.
    },
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user",
    },
    status: {
        type: String,
        enum: ["Banned", "Unbanned"],
        default: "Unbanned",
    },
    avatar: {
        url: { type: String, default: null, },
        public_id: { type: String, default: null, }, // for image deletion purpose.
    },
    refreshToken: {
        type: String,
        default: null,
    }, // store refresh token for session.

    reset_token: { type: String, default: null, },
    reset_token_expire: {
        type: String, default: () => new Date(Date.now() + 60 * 60 * 1000)
    },// 1 hour from now

    // Optional profile fields.
    phone: { type: String, default: null },
    address: addressSchema,
    isVerified: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
},
    { timestamps: true }
);

// Index for faster lookup.
// userSchema.index({ email: 1 });

// TTL[Time To live] index to remove users 30 days after deletion.
userSchema.index({ deletedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export default mongoose.model("User", userSchema);