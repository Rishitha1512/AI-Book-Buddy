const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const {
  PutObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");

const { s3Client, bucketName } = require("../config/s3");

const {
  loadPDF,
  splitDocuments,
  storeChunks,
  deleteDocumentChunks,
} = require("../services/rag");

const Document = require("../models/Document");
const Chat = require("../models/Chat");

const router = express.Router();

// Maximum PDF size: 10 MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Maximum documents per user
const MAX_DOCUMENTS = 10;

// Ensure uploads directory exists
const uploadDirectory = path.join(process.cwd(), "uploads");

fs.mkdirSync(uploadDirectory, { recursive: true });

// Safely delete a temporary uploaded file
async function removeUploadedFile(filePath) {
  if (!filePath) return;

  try {
    await fs.promises.unlink(filePath);
    console.log("🗑️ Temporary PDF deleted");
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Failed to delete temporary PDF:", error);
    }
  }
}

// Delete an S3 object
async function removeS3File(key) {
  if (!key) return;

  try {
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: key,
      })
    );

    console.log("🗑️ S3 PDF deleted:", key);
  } catch (error) {
    console.error("Failed to delete S3 PDF:", error);
  }
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    cb(null, `${randomUUID()}.pdf`);
  },
});

// Validate PDF extension and MIME type
const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();

  if (
    extension !== ".pdf" ||
    file.mimetype !== "application/pdf"
  ) {
    const error = new Error("Only PDF files are allowed.");
    error.code = "INVALID_FILE_TYPE";

    return cb(error);
  }

  cb(null, true);
};

// Configure Multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

// PDF upload route
router.post("/", async (req, res) => {
  try {
    // STEP 0 — Check the user's document limit BEFORE uploading
    console.log("🔍 Checking user's document count...");

    const documentCount = await Document.countDocuments({
      clerkUserId: req.clerkUserId,
    });

    console.log(`📚 Current documents: ${documentCount}/${MAX_DOCUMENTS}`);

    if (documentCount >= MAX_DOCUMENTS) {
      return res.status(429).json({
        error: "Document limit reached.",
        message:
          "You can store a maximum of 10 documents in your library. Please delete a document before uploading another.",
        limit: MAX_DOCUMENTS,
        currentCount: documentCount,
      });
    }

    // Continue with Multer only if the user has an available slot
    upload.single("pdf")(req, res, async (uploadError) => {

      // Handle Multer errors
      if (uploadError) {
        await removeUploadedFile(req.file?.path);

        if (uploadError.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            error: "PDF file is too large.",
            message: "Maximum allowed PDF size is 10 MB.",
            maxSize: "10 MB",
          });
        }

        if (uploadError.code === "INVALID_FILE_TYPE") {
          return res.status(400).json({
            error: uploadError.message,
          });
        }

        return res.status(400).json({
          error: "File upload failed.",
          message: "Please check the uploaded file and try again.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          error: "No PDF file uploaded.",
        });
      }

      // Track resources so we can clean them up if processing fails
      let uploadedS3Key = null;
      let savedDoc = null;

      try {
        console.log("🚀 UPLOAD REQUEST");
        console.log("File:", req.file.originalname);
        console.log("Size:", req.file.size);

        // Read the temporary local file
        const fileBuffer = await fs.promises.readFile(req.file.path);

        // Verify the actual PDF signature
        const signature = fileBuffer.subarray(0, 5).toString();

        if (signature !== "%PDF-") {
          return res.status(400).json({
            error: "Invalid PDF file.",
            message: "The uploaded file is not a valid PDF.",
          });
        }

        // STEP 1 — Upload original PDF to AWS S3
        console.log("☁️ Uploading PDF to AWS S3...");

        const s3Key = `users/${req.clerkUserId}/${randomUUID()}.pdf`;

        await s3Client.send(
          new PutObjectCommand({
            Bucket: bucketName,
            Key: s3Key,
            Body: fileBuffer,
            ContentType: "application/pdf",
          })
        );

        uploadedS3Key = s3Key;

        console.log("✅ PDF uploaded to S3");
        console.log("S3 object key:", s3Key);

        // STEP 2 — Load PDF using the temporary local file
        console.log("📖 Loading PDF...");

        const docs = await loadPDF(req.file.path);

        console.log("✅ PDF loaded");
        console.log("Pages:", docs.length);

        // STEP 3 — Split documents
        console.log("✂️ Splitting documents...");

        const chunks = await splitDocuments(docs);

        console.log("✅ Documents split");
        console.log("Chunks:", chunks.length);

        // STEP 4 — Save document metadata and S3 key in MongoDB
        console.log("💾 Creating MongoDB document...");

        savedDoc = await Document.create({
          clerkUserId: req.clerkUserId,
          fileName: req.file.originalname,
          pages: docs.length,
          s3Key: uploadedS3Key,
        });

        console.log("✅ MongoDB document created");
        console.log("Document ID:", savedDoc._id);

        // STEP 5 — Store chunks in Qdrant
        console.log("🔵 Storing chunks in Qdrant...");

        await storeChunks(chunks, savedDoc._id);

        console.log("✅ Stored in Qdrant");

        // STEP 6 — Create chat
        console.log("💬 Creating chat...");

        await Chat.create({
          documentId: savedDoc._id,
          messages: [],
        });

        console.log("✅ Chat created");

        // STEP 7 — Return response
        return res.json({
          message: "PDF processed successfully",
          documentId: savedDoc._id,
          pages: docs.length,
          chunks: chunks.length,
        });

      } catch (error) {
        console.error("🔥 UPLOAD ERROR:", error);

        // CLEANUP — Remove resources created during this upload
        if (savedDoc) {
          try {
            await Chat.deleteOne({
              documentId: savedDoc._id,
            });
          } catch (cleanupError) {
            console.error("Failed to clean up chat:", cleanupError);
          }

          try {
            await deleteDocumentChunks(savedDoc._id);
          } catch (cleanupError) {
            console.error("Failed to clean up Qdrant chunks:", cleanupError);
          }

          try {
            await Document.deleteOne({
              _id: savedDoc._id,
            });
          } catch (cleanupError) {
            console.error("Failed to clean up MongoDB document:", cleanupError);
          }
        }

        await removeS3File(uploadedS3Key);

        return res.status(500).json({
          error: "Upload failed",
          message: "Something went wrong while processing your PDF.",
        });

      } finally {
        // Always delete the temporary local PDF
        await removeUploadedFile(req.file?.path);
      }
    });

  } catch (error) {
    console.error("🔥 DOCUMENT COUNT CHECK ERROR:", error);

    return res.status(500).json({
      error: "Unable to check document limit.",
      message: "Something went wrong. Please try again.",
    });
  }
});

module.exports = router;
