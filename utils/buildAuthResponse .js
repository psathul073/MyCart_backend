import { signToken } from "./signToken.js";

// Helper fun: send tokens.
export const buildAuthResponse = (user) => {
    const accessToken = signToken({ id: user._id, role: user.role }, process.env.JWT_SECRET, "15m"); // short-lived.
    const refreshToken = signToken({ id: user._id, role: user.role }, process.env.JWT_REFRESH_SECRET, "7d"); // long-lived.

    return {
        type: true,
        user: {
            id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
            avatar: user.avatar || null,
            status: user.status,
        },
        tokens: { accessToken, refreshToken },
    }
};