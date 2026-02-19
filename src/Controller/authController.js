const User = require("../Models/Users");
const { hashPassword, comparePassword } = require("../Utils/hashPassword");
const generateToken = require("../Utils/generateToken");
const sendVerificationEmail = require("../Utils/VerificationMailer");
const jwt = require("jsonwebtoken");
const { sendSuccess, sendError } = require("../Utils/apiResponse");

// Validation helpers
const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validateRegister = (body) => {
  const { Fullname, email, password } = body;
  if (!Fullname?.trim()) return "Full name is required.";
  if (Fullname.trim().length < 2) return "Full name must be at least 2 characters.";
  if (!email?.trim()) return "Email is required.";
  if (!validateEmail(email.trim())) return "Invalid email format.";
  if (!password) return "Password is required.";
  if (password.length < 6) return "Password must be at least 6 characters.";
  return null;
};
const validateLogin = (body) => {
  const { email, password } = body;
  if (!email?.trim()) return "Email is required.";
  if (!validateEmail(email.trim())) return "Invalid email format.";
  if (!password) return "Password is required.";
  return null;
};

/**
 * POST /api/auth/register
 * Register a new user and send verification email.
 */
exports.register = async (req, res) => {
  try {
    const validationError = validateRegister(req.body);
    if (validationError) {
      return sendError(res, validationError, 400);
    }

    const { Fullname, email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return sendError(res, "An account with this email already exists.", 409);
    }

    const hashedPassword = await hashPassword(password);
    const user = await User.create({
      Fullname: Fullname.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    const token = generateToken(user._id);
    let emailSent = false;
    try {
      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        await sendVerificationEmail(normalizedEmail, token);
        emailSent = true;
      }
    } catch (emailErr) {
      console.warn("Verification email failed (user still created):", emailErr?.message || emailErr);
    }

    // In development without email config, allow login without verification
    if (!emailSent && process.env.NODE_ENV !== "production") {
      await User.findByIdAndUpdate(user._id, { isVerified: true });
      user.isVerified = true;
    }

    const message = emailSent
      ? "Registration successful. Please check your email to verify your account."
      : process.env.NODE_ENV === "production"
        ? "Account created. Verification email could not be sent; please contact support."
        : "Account created. You can sign in (email verification skipped in development).";

    return sendSuccess(
      res,
      {
        user: {
          id: user._id,
          email: user.email,
          fullName: user.Fullname,
          isVerified: user.isVerified,
        },
      },
      message,
      201
    );
  } catch (err) {
    console.error("Register error:", err);
    return sendError(res, "Registration failed. Please try again.", 500, err);
  }
};

/**
 * POST /api/auth/login
 * Authenticate user and return JWT.
 */
exports.login = async (req, res) => {
  try {
    const validationError = validateLogin(req.body);
    if (validationError) {
      return sendError(res, validationError, 400);
    }

    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
      return sendError(res, "Invalid email or password.", 401);
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return sendError(res, "Invalid email or password.", 401);
    }

    if (!user.isVerified) {
      return sendError(res, "Please verify your email before signing in.", 403);
    }

    const token = generateToken(user._id);

    return sendSuccess(res, {
      token,
      user: {
        id: user._id,
        email: user.email,
        fullName: user.Fullname,
        isVerified: user.isVerified,
      },
    }, "Login successful.");
  } catch (err) {
    return sendError(res, "Login failed. Please try again.", 500, err);
  }
};

/**
 * GET /api/auth/verify/:token  OR  GET /api/auth/verify?token=...
 * Verify email using the JWT sent in the registration email.
 * - Token is from generateToken(userId) and payload is { id: userId }.
 * - Returns HTML when opened in browser (email link), JSON when Accept: application/json (SPA).
 */
exports.verify = async (req, res) => {
  const wantsJson =
    req.get("Accept")?.includes("application/json") || req.query.format === "json";
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";

  // Token can be in path (email link to backend) or query (SPA calling API)
  const token = (req.params && req.params.token) || req.query.token;
  if (!token || typeof token !== "string") {
    if (wantsJson) {
      return sendError(res, "Verification token is missing.", 400);
    }
    res.set("Content-Type", "text/html");
    return res.status(400).send(verificationFailedHtml(frontendUrl, "Verification token is missing."));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id;
    if (!userId) {
      if (wantsJson) return sendError(res, "Invalid verification token.", 400);
      res.set("Content-Type", "text/html");
      return res.status(400).send(verificationFailedHtml(frontendUrl, "Invalid verification token."));
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { isVerified: true },
      { new: true }
    );
    if (!user) {
      if (wantsJson) return sendError(res, "User not found.", 404);
      res.set("Content-Type", "text/html");
      return res.status(404).send(verificationFailedHtml(frontendUrl, "User not found."));
    }

    if (wantsJson) {
      return sendSuccess(res, { verified: true }, "Email verified successfully.");
    }

    res.set("Content-Type", "text/html");
    res.send(verificationSuccessHtml(frontendUrl));
  } catch (err) {
    const isExpired = err.name === "TokenExpiredError";
    const message = isExpired
      ? "Verification link has expired. Please sign up again or request a new link."
      : "Verification link is invalid or has expired.";
    const statusCode = isExpired ? 401 : 400;

    if (wantsJson) {
      return sendError(res, message, statusCode);
    }
    res.set("Content-Type", "text/html");
    res.status(statusCode).send(verificationFailedHtml(frontendUrl, message));
  }
};

function verificationSuccessHtml(frontendLoginUrl) {
  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email Verified</title>
    <style>
      body { display: flex; justify-content: center; align-items: center; min-height: 100vh; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f3f4f6; margin: 0; }
      .container { background: #fff; padding: 40px 60px; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.1); text-align: center; }
      h1 { color: #10B981; margin-bottom: 20px; }
      p { color: #374151; font-size: 18px; }
      a { display: inline-block; margin-top: 25px; padding: 12px 28px; background: #3B82F6; color: white; border-radius: 8px; text-decoration: none; font-weight: 600; transition: 0.2s; }
      a:hover { background: #2563EB; }
    </style>
  </head>
  <body>
    <div class="container">
      <h1>✔ Email Verified</h1>
      <p>Your email has been verified. You can now sign in to your account.</p>
      <a href="${frontendLoginUrl}/login">Go to Login</a>
    </div>
  </body>
  </html>
  `;
}

function verificationFailedHtml(frontendSignupUrl, message) {
  const text = message || "The verification link is invalid or has expired.";
  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verification Failed</title>
    <style>
      body { display: flex; justify-content: center; align-items: center; min-height: 100vh; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f3f4f6; margin: 0; }
      .container { background: #fff; padding: 40px 60px; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.1); text-align: center; }
      h1 { color: #EF4444; margin-bottom: 20px; }
      p { color: #374151; font-size: 18px; }
      a { display: inline-block; margin-top: 25px; padding: 12px 28px; background: #EF4444; color: white; border-radius: 8px; text-decoration: none; font-weight: 600; }
      a:hover { background: #B91C1C; }
    </style>
  </head>
  <body>
    <div class="container">
      <h1>❌ Verification Failed</h1>
      <p>${text}</p>
      <a href="${frontendSignupUrl}/signin">Sign up again</a>
    </div>
  </body>
  </html>
  `;
}

/**
 * GET /api/auth/health
 * Health check for auth service.
 */
exports.health = (req, res) => {
  return sendSuccess(res, { service: "auth", status: "ok" });
};
