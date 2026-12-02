const express = require("express");
const mongoose = require("mongoose");

const { askQuestion } = require("../services/rag");
const Chat = require("../models/Chat");
const Document = require("../models/Document");
const chatRateLimit = require("../middleware/chatRateLimit");

const router = express.Router();

// GET chat history for an owned document
router.get("/:documentId", async (req, res) => {
  try {
    const { documentId } = req.params;

    console.log("📖 GET CHAT");
    console.log("Document ID:", documentId);
    console.log("Authenticated user:", req.clerkUserId);

    if (!documentId || !mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        error: "Valid document ID is required",
      });
    }

    // Verify that the document belongs to the authenticated user
    const document = await Document.findOne({
      _id: documentId,
      clerkUserId: req.clerkUserId,
    });

    if (!document) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    const chat = await Chat.findOne({
      documentId,
    });

    if (!chat) {
      return res.json({
        messages: [],
      });
    }

    res.json(chat);
  } catch (error) {
    console.error("🔥 FETCH CHAT ERROR:", error);
    console.error("MESSAGE:", error.message);
    console.error("STACK:", error.stack);

    res.status(500).json({
      error: "Failed to fetch chat",
    });
  }
});

// POST a message to an owned document's chat
router.post("/", chatRateLimit, async (req, res) => {
  try {
    const { message, documentId } = req.body;

    console.log("🚀 CHAT REQUEST");
    console.log("Message:", message);
    console.log("Document ID:", documentId);
    console.log("Authenticated user:", req.clerkUserId);

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Message is required",
      });
    }

    if (!documentId || !mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        error: "Valid document ID is required",
      });
    }

    // Verify document ownership BEFORE accessing chat or calling Gemini
    const document = await Document.findOne({
      _id: documentId,
      clerkUserId: req.clerkUserId,
    });

    if (!document) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    console.log("🔍 Finding chat...");

    let chat = await Chat.findOne({ documentId });

    if (!chat) {
      console.log("🆕 Creating chat...");

      chat = new Chat({
        documentId,
        messages: [],
      });
    }

    // Read previous messages BEFORE adding the current question
    const history = chat.messages.slice(-4).map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    // Save the current question in the chat
    chat.messages.push({
      role: "user",
      content: message.trim(),
    });

    console.log("🤖 Calling askQuestion...");

    // Pass previous conversation to the RAG pipeline
    const result = await askQuestion(
      message.trim(),
      documentId,
      history
    );

    console.log("✅ askQuestion returned:");
    console.log(result);

    chat.messages.push({
      role: "assistant",
      content: result.answer,
      citations: result.citations,
    });

    await chat.save();

    console.log("✅ Chat saved");

    res.json(result);
  } catch (err) {
    console.error("🔥🔥 CHAT ERROR 🔥🔥");
    console.error("MESSAGE:", err.message);
    console.error("STACK:", err.stack);

    res.status(500).json({
      error: "Chat failed",
    });
  }
});

module.exports = router;
