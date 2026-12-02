require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { clerkMiddleware } = require("@clerk/express");

const connectMongo = require("./config/mongo");

const uploadRoute = require("./routes/upload");
const chatRoute = require("./routes/chat");
const documentsRoute = require("./routes/documents");

const requireAuth = require("./middleware/requireAuth");

const app = express();

// Connect to MongoDB
connectMongo();

// Clerk middleware must run before other middleware
app.use(clerkMiddleware());

// General middleware
app.use(cors());
app.use(express.json());

// Public route
app.get("/", (req, res) => {
  res.json({ message: "Backend running" });
});

// Protected routes
app.use("/upload", requireAuth, uploadRoute);
app.use("/chat", requireAuth, chatRoute);
app.use("/documents", requireAuth, documentsRoute);

const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});