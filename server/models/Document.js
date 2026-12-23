const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema({
  clerkUserId: {
    type: String,
    required: true,
  },

  fileName: {
    type: String,
    required: true,
  },

  pages: {
    type: Number,
    default: 0,
  },

  // S3 object key for the original PDF
  s3Key: {
    type: String,
    default: null,
  },

  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Document", documentSchema);
