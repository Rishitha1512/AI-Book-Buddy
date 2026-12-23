require("dotenv").config();

const {
  PutObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");

const { s3Client, bucketName } = require("./config/s3");

async function testS3() {
  const testKey = `connection-tests/test-${Date.now()}.txt`;

  try {
    // Upload a small test object
    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: testKey,
        Body: "Hello from AI Book Buddy!",
        ContentType: "text/plain",
      })
    );

    console.log("SUCCESS: Connected to AWS S3!");
    console.log("Test object uploaded:", testKey);

    // Delete the test object
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: testKey,
      })
    );

    console.log("SUCCESS: Test object deleted!");
  } catch (error) {
    console.error("S3 connection failed:", error.message);
  }
}

testS3();
