import jwt from "jsonwebtoken";

// Helper fun: sign JWT.
export const signToken = (payload, secret, expiresIn = "15m") => {
    return jwt.sign(payload, secret, { expiresIn });
}