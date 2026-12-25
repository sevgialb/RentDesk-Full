import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "rentdesk_super_secret_lab_key_2026";

export function signToken(user) {
  return jwt.sign(
    {
      userId: user.user_id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "12h" },
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: "Oturum gerekli. Lütfen giriş yapın." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Oturum süresi doldu veya geçersiz token." });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Kimlik doğrulaması gerekli." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Yetkisiz işlem: Bu işlem yalnızca [${roles.join(", ")}] rolü tarafından yapılabilir.`,
      });
    }
    return next();
  };
}
