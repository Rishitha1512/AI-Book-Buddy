const userLimits = new Map();

const MAX_MESSAGES = 10;
const WINDOW_MS = 60 * 60 * 1000; // 1 hour

function chatRateLimit(req, res, next) {
  const userId = req.clerkUserId;
  const now = Date.now();

  let userLimit = userLimits.get(userId);

  // Start a new one-hour window if needed
  if (!userLimit || now - userLimit.startTime >= WINDOW_MS) {
    userLimit = {
      count: 0,
      startTime: now,
    };
  }

  // Block after 10 messages
  if (userLimit.count >= MAX_MESSAGES) {
    const remainingTime = WINDOW_MS - (now - userLimit.startTime);

    return res.status(429).json({
      error: "Chat limit reached",
      message: "You've reached your chat limit. Please try again after 1 hour.",
      retryAfter: Math.ceil(remainingTime / 1000),
    });
  }

  userLimit.count++;

  userLimits.set(userId, userLimit);

  next();
}

module.exports = chatRateLimit;
