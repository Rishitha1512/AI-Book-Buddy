const { S3Client } = require("@aws-sdk/client-s3");

// Create an S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
});

// Our S3 bucket name
const bucketName = process.env.AWS_S3_BUCKET_NAME;

module.exports = {
  s3Client,
  bucketName,
};
