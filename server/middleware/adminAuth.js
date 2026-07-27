const { decode } = require("../../node_modules/next-auth/jwt");

function getCookie(request, name) {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return null;

  for (const cookie of cookieHeader.split(";")) {
    const separatorIndex = cookie.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = cookie.slice(0, separatorIndex).trim();
    if (key === name) {
      return decodeURIComponent(cookie.slice(separatorIndex + 1));
    }
  }

  return null;
}

async function requireAdmin(request, response, next) {
  try {
    const token = await readToken(request);

    if (!token) {
      return response.status(401).json({ error: "Authentication required" });
    }

    if (!isAllowedOrigin(request)) {
      return response.status(403).json({ error: "Invalid request origin" });
    }

    if (token.role !== "admin") {
      return response.status(403).json({ error: "Admin access required" });
    }

    request.auth = {
      userId: token.id,
      email: token.email,
      role: token.role,
    };

    return next();
  } catch (error) {
    console.error("Admin authentication error:", error);
    return response.status(401).json({ error: "Invalid session" });
  }
}

async function readToken(request) {
  const sessionToken =
    getCookie(request, "next-auth.session-token") ||
    getCookie(request, "__Secure-next-auth.session-token");
  if (!sessionToken) return null;

  return decode({
    token: sessionToken,
    secret: process.env.NEXTAUTH_SECRET,
  });
}

function isAllowedOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;

  const allowedOrigins = new Set(
    [
      process.env.NEXTAUTH_URL,
      process.env.FRONTEND_URL,
      "http://localhost:3000",
    ].filter(Boolean)
  );
  return allowedOrigins.has(origin);
}

async function requireAuthenticated(request, response, next) {
  try {
    const token = await readToken(request);
    if (!token) {
      return response.status(401).json({ error: "Authentication required" });
    }
    if (!isAllowedOrigin(request)) {
      return response.status(403).json({ error: "Invalid request origin" });
    }

    request.auth = {
      userId: token.id,
      email: token.email,
      role: token.role,
    };
    return next();
  } catch (error) {
    return response.status(401).json({ error: "Invalid session" });
  }
}

function requireOwnerOrAdmin(source, field) {
  return [
    requireAuthenticated,
    (request, response, next) => {
      const ownerId = request[source]?.[field];
      if (request.auth.role === "admin" || ownerId === request.auth.userId) {
        return next();
      }
      return response.status(403).json({ error: "Access denied" });
    },
  ];
}

module.exports = {
  requireAdmin,
  requireAuthenticated,
  requireOwnerOrAdmin,
};
