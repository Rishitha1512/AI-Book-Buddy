const express = require("express");
const mongoose = require("mongoose");

const Document = require("../models/Document");
const Chat = require("../models/Chat");
const { deleteDocumentChunks } = require("../services/rag");

const {
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");

const { s3Client, bucketName } = require("../config/s3");

const router = express.Router();

// 1. Get all documents belonging to the authenticated user
router.get("/user/:clerkUserId", async (req, res) => {
  try {
    const documents = await Document.find({
      clerkUserId: req.clerkUserId,
    }).sort({
      uploadedAt: -1,
    });

    res.json(documents);
  } catch (error) {
    console.error("Error fetching user documents:", error);

    res.status(500).json({
      error: "Failed to fetch documents",
    });
  }
});

// 2. Get one document only if it belongs to the authenticated user
router.get("/:documentId", async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    const document = await Document.findOne({
      _id: documentId,
      clerkUserId: req.clerkUserId,
    });

    if (!document) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    res.json(document);
  } catch (error) {
    console.error("Error fetching document:", error);

    res.status(500).json({
      error: "Server error",
    });
  }
});

// 3. Delete a document and its associated data
router.delete("/:documentId", async (req, res) => {
  try {
    const { documentId } = req.params;

    // Validate document ID
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    // Find document belonging to the authenticated user
    const document = await Document.findOne({
      _id: documentId,
      clerkUserId: req.clerkUserId,
    });

    if (!document) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    // STEP 1: Delete original PDF from S3
    if (document.s3Key) {
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: document.s3Key,
        })
      );

      console.log("Deleted PDF from S3:", document.s3Key);
    }

    // STEP 2: Delete document vectors from Qdrant
    await deleteDocumentChunks(document._id);

    // STEP 3: Delete chat history from MongoDB
    await Chat.deleteOne({
      documentId: document._id,
    });

    // STEP 4: Delete document metadata from MongoDB
    await document.deleteOne();

    console.log(`Document deleted: ${document._id}`);

    return res.json({
      message: "Document deleted successfully",
      documentId: document._id,
    });
  } catch (error) {
    console.error("Error deleting document:", error);

    return res.status(500).json({
      error: "Failed to delete document",
      message: "Something went wrong while deleting the document.",
    });
  }
});

module.exports = router;
