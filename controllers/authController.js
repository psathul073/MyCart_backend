import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import { buildAuthResponse } from '../utils/buildAuthResponse .js';
import { signToken } from '../utils/signToken.js';
import sendEmail from '../utils/sendEmail.js';
import jwt from "jsonwebtoken";
import crypto from "node:crypto";

// POST /api/auth/register.
export const registerUser = async (req, res) => {
    try {

        const { username, email, password } = req.body;

        if (!email || !username || !password) {
            return res.status(400).json({ type: false, message: "Username, Email, Password required" });
        }
        // Check user already exists.
        const exists = await User.findOne({ email });
        if (exists) return res.status(400).json({ type: false, message: "Email already in use" });

        // Password hash.
        const hash = await bcrypt.hash(password, 10);

        // Create new user
        const user = await User.create({ username, email, password: hash });

        res.status(201).json({ type: true, message: "User registered successfully" });

    } catch (error) {
        console.error("Register error:", error);
        res.status(500).json({ type: false, message: "Registration failed" });
    }
};

// POST /api/auth/login.
export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) return res.status(400).json({ type: false, message: "Email and password required" });

        // Check user credentials.
        const user = await User.findOne({ email }).select("+password");
        if (!user) return res.status(401).json({ type: false, message: "Invalid credentials" });

        // check account is banned.
        if (user.status === "Banned") return res.status(423).json({ type: false, message: "Your account is temporary locked !" })

        // Check account is deleted stage.
        if (user.isDeleted) return res.status(423).json({ type: false, message: `Your account is schedule to deleted at ${user.deletedAt.toLocaleDateString()}` });

        // Check password.
        const validPass = await bcrypt.compare(password, user.password);

        if (!validPass) return res.status(401).json({ type: false, message: "Invalid credentials" });

        const accessToken = buildAuthResponse(user).tokens?.accessToken;
        const refreshToken = buildAuthResponse(user).tokens.refreshToken;

        // Store refresh token in db.
        user.refreshToken = refreshToken;
        await user.save();

        // Send refresh token in httpOnly cookie.
        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "Strict",
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7Day
        });

        res.json(buildAuthResponse(user));

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ type: false, message: "Login failed" });
    }
};

// POST /api/auth/refresh.
export const refresh = async (req, res) => {
    try {

        const refreshToken = req.cookies.refreshToken;

        if (!refreshToken) return res.status(401).json({ message: "Missing refresh token" });
        const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
        const user = await User.findById(decoded.id);


        if (!user || user.refreshToken !== refreshToken) {
            return res.status(403).json({ message: "Invalid refresh token" });
        }

        // Issue new short-lived access token.
        const accessToken = signToken({ id: user._id, role: user.role }, process.env.JWT_SECRET, "15m"); // short-lived.

        res.json({
            accessToken,
            user: { id: user._id, username: user.username, email: user.email, role: user.role, avatar: user.avatar }
        });

    } catch (error) {
        console.error("Refresh error:", error);
        res.status(401).json({ message: "Invalid refresh token" });
    }
};

// POST /api/auth/forgot-pwd.
export const forgot = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email: email });
        if (!user) return res.status(404).json({ message: "Invalid email!" });

        const token = crypto.randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now.

        // Save token and expire in user database.
        user.reset_token = token;
        user.reset_token_expire = expires;
        await user.save();

        // Generate rest link.
        const resetLink = `${process.env.FRONTEND_URL}/reset-password/${token}`;

        // Send email
        await sendEmail({
            to: email,
            subject: '🔐 Password Reset Request',
            text: 'Set a new password.',
            html: `
          <p>Hi there,</p>
          <p>We received a request to reset your password. Click the link below to reset it:</p>
          <a href="${resetLink}">Reset Password</a>
          <p>If you didn’t request this, please ignore this email.</p>
        `
        });

        res.status(200).json({ status: "success", message: "Password reset link sent." });

    } catch (error) {
        console.error("Forgot password error:", error);
        res.status(500).json({ message: "Forgot password error." });
    }
};

// POST /api/auth/reset-pwd.
export const reset = async (req, res) => {
    try {

        const { password, cPassword, token } = req.body;

        if (password !== cPassword) return res.status(406).json({ message: "Password is not matched." });

        const user = await User.findOne({ reset_token: token }).select(" reset_token reset_token_expire");

        // if the token exists and is not expired
        if (!user || user.reset_token_expire < Date.now()) return res.status(408).json({ message: "Token is invalid or expired" });

        // Password hash.
        const hashedPassword = await bcrypt.hash(password, 10);
        user.password = hashedPassword;
        user.reset_token = null;
        user.reset_token_expire = null;

        await user.save();
        res.status(200).json({ status: "success", message: "Password reset successfully" });

    } catch (error) {
        console.error("Reset password error:", error);
        res.status(500).json({ message: "Password reset error." });
    }
};

// POST /api/auth/logout.
export const logout = async (req, res) => {
    try {
        const token = req.cookies.refreshToken;
        if (!token) return res.sendStatus(204)
        const user = await User.findOne({ refreshToken: token });

        if (user) {
            user.refreshToken = null;
            await user.save();
        };

        res.clearCookie("refreshToken");
        res.json({ message: "Logged out successfully" });

    } catch (error) {
        console.error("User logout error:", error);
        res.status(500).json({ status: "failure", message: "User logout error." })
    }
};
