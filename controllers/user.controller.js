import User from "../models/user.model.js";
import Key from "../models/key.model.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 86400000,
});

export const handelSignup = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    const trimmedName = typeof name === "string" ? name.trim() : "";
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!trimmedName || !normalizedEmail || !password) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res
        .status(400)
        .json({ success: false, message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
    });

    try {
      await Key.create({
        userId: newUser._id,
        email: normalizedEmail,
        password,
      });
    } catch (keyError) {
      await User.findByIdAndDelete(newUser._id);
      throw keyError;
    }

    const token = jwt.sign(
      { email: newUser.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.cookie("token", token, getCookieOptions());

    res.status(201).json({
      success: true,
      token,
      user: { name: newUser.name, email: newUser.email },
      message: "User registered successfully",
    });
  } catch (error) {
    console.error("Signup Error:", error);
    res
      .status(500)
      .json({ success: false, message: "Server error: " + error.message });
  }
};

export const handelLogin = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!normalizedEmail || !password || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    let user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      const escapedEmail = normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      user = await User.findOne({
        email: { $regex: `^${escapedEmail}$`, $options: "i" },
      });
    }
    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid credentials" });
    }

    let isMatch = false;
    if (user.password) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      const keyRecord = await Key.findOne({
        $or: [{ userId: user._id }, { email: normalizedEmail }],
      });
      if (keyRecord?.password) {
        isMatch = keyRecord.password.startsWith("$2")
          ? await bcrypt.compare(password, keyRecord.password)
          : keyRecord.password === password;
      }
    }

    if (!isMatch) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    res.cookie("token", token, getCookieOptions());
    res.status(200).json({
      success: true,
      token,
      user: { name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Login Error:", error.message);
    res
      .status(500)
      .json({ success: false, message: "Server error: " + error.message });
  }
};

export const handelLogout = async (req, res) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });
    res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout Error:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
