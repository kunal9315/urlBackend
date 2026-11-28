import jwt from "jsonwebtoken";

export default async function authVerifyMiddleware(req, res, next) {
  const bearerHeader = req.headers.authorization;
  const bearerToken =
    bearerHeader && bearerHeader.startsWith("Bearer ")
      ? bearerHeader.slice(7).trim()
      : null;

  const token = req.cookies?.token || bearerToken;

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res
      .status(401)
      .json({ success: false, message: "Unauthorized - Invalid token" });
  }
}
