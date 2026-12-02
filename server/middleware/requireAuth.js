const { getAuth } = require("@clerk/express");

const requireAuth = (req, res, next) => {
  const { isAuthenticated, userId } = getAuth(req);

  if (!isAuthenticated || !userId) {
    return res.status(401).json({
      error: "Unauthorized",
      message: "Please sign in to continue.",
    });
  }

  // Set user ID from the verified Clerk session
  req.clerkUserId = userId;

  next();
};

module.exports = requireAuth;