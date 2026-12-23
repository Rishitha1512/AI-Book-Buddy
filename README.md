# BookBuddy

An AI-powered PDF assistant that allows users to upload documents and have intelligent conversations with them.

Built using **Retrieval-Augmented Generation (RAG)**, BookBuddy combines semantic search with **Google Gemini** to provide accurate, context-aware answers from uploaded PDFs with document-specific retrieval and source citations.

---

# Overview

BookBuddy transforms static PDF documents into interactive knowledge sources.

Users can upload books, research papers, or any PDF document and ask questions about the content. The application retrieves relevant sections from the uploaded document and uses AI to generate accurate responses with supporting sources.

The application follows a **Retrieval-Augmented Generation (RAG) pipeline**:

```
User uploads PDF
       ↓
Multer validates and temporarily stores PDF
       ↓
Upload original PDF to AWS S3
       ↓
PDF text extraction
       ↓
Text splitting into chunks
       ↓
Generate vector embeddings
       ↓
Store embeddings in Qdrant Vector Database
       ↓
Retrieve relevant document chunks
       ↓
Google Gemini generates contextual response
       ↓
Display answer with source citations
```
---

# Features

## Document Library

- View all previously uploaded documents in a personal library
- Browse uploaded books and papers in a centralized archive
- Each document stores metadata such as:
  - File name
  - Upload date
  - Number of pages
- Open any previous document and continue working instantly
- Delete uploaded documents from the personal library
- Deleting a document also removes its associated chat history and Qdrant vector embeddings

---

## AI Chat With Documents

- Upload PDF documents and start conversations with them
- Ask questions about the uploaded content
- Receive AI-generated answers based only on the selected document
- Document-specific retrieval prevents information mixing between different PDFs

---

## Retrieval-Augmented Generation (RAG)

- Converts PDF content into searchable vector embeddings
- Uses semantic similarity search to find relevant document sections
- Provides context-aware responses using retrieved information
- Powered by Google Gemini for AI generation

---

## Chat History & Document Memory

- Conversations are stored separately for each document
- Reopen any book from the library and continue previous discussions
- Previous questions and AI responses are automatically restored

---

## Source Citations

- Every AI response includes supporting document sources
- Displays:
  - Page number
  - Retrieved text preview

This allows users to verify answers directly from the original PDF.

---

## Authentication

- Secure user authentication using Clerk
- Each user's uploaded documents are stored separately
- Personal document library for every account

---

## PDF Processing

- Upload and process PDF documents
- Extract text automatically
- Split large documents into searchable chunks
- Generate embeddings for efficient retrieval
- Maximum allowed PDF upload size: 10 MB.
- Each user can store a maximum of 10 documents in their library
- Uploads are blocked when the document limit is reached
- Deleting a document frees up a slot for another upload

## Cloud PDF Storage (AWS S3)

- Original uploaded PDF files are stored in Amazon S3.
- Uses a private S3 bucket with Block Public Access enabled.
- Integrates AWS SDK for JavaScript v3 for S3 operations.
- Each uploaded PDF is stored under a user-specific folder.
- MongoDB stores the corresponding S3 object key alongside document metadata.
- Temporary local PDF files are deleted after processing.
- Deleting a document also removes its original PDF from S3.
- AWS IAM policies restrict application access to the required S3 operations.

## Chat Usage Limits

- Each authenticated user can send up to 10 chat messages per hour.
- The limit applies across the user's documents.
- Further messages are temporarily blocked after reaching the limit.
- The backend returns an HTTP 429 Too Many Requests response.
- The frontend displays a chat-limit notification and countdown timer.
- Chat input is disabled until the waiting period expires.
---

# Tech Stack

## Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Clerk Authentication
- Lucide React Icons

---

## Backend

- Node.js
- Express.js
- LangChain
- Multer

---

## AI & Database

- Google Gemini API
- Gemini Embeddings
- Qdrant Cloud Vector Database
- Retrieval-Augmented Generation (RAG)

---

## Storage

- **MongoDB**
  - Document metadata
  - User document relationships
  - Chat history
  - S3 object keys

- **Amazon S3**
  - Original PDF file storage
  - Private cloud object storage
  - User-specific object organization
  - PDF deletion when documents are removed

- **Qdrant**
  - Vector embeddings
  - Semantic document search

---

## Deployment

Frontend:
- Vercel

Backend:
- Render

Cloud Storage:
- Amazon Web Services (AWS S3)

---

# Installation & Setup

## Prerequisites

Make sure you have:

- Node.js >= 18
- npm
- Google Gemini API Key
- Qdrant Cloud Account
- MongoDB Database
- Clerk Account

---

# 1. Clone Repository

```bash
git clone https://github.com/Rishitha1512/AI-Book-Buddy.git
```

---

# 2. Backend Setup

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create a `.env` file:

```env
PORT=5000

GOOGLE_API_KEY=your_gemini_api_key

QDRANT_URL=your_qdrant_url
QDRANT_API_KEY=your_qdrant_api_key

MONGO_URI=your_mongodb_connection_string

AWS_ACCESS_KEY_ID=your_aws_access_key_id
AWS_SECRET_ACCESS_KEY=your_aws_secret_access_key
AWS_REGION=ap-south-1
AWS_S3_BUCKET_NAME=your_s3_bucket_name
```
**AWS S3 Configuration**

To enable PDF cloud storage:

1. Create an AWS account and an S3 bucket.
2. Configure an IAM user or another AWS identity with the required S3 permissions.
3. Provide the AWS credentials and bucket configuration in the backend `.env` file.
4. Keep AWS credentials private and never commit them to GitHub.

The application uses Amazon S3 to store original PDF files, while MongoDB stores document metadata and S3 object keys.

Start backend:

```bash
npm run dev
```

---

# 3. Frontend Setup

Navigate to the client directory:

```bash
cd client
```

Install dependencies:

```bash
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_key

CLERK_SECRET_KEY=your_clerk_secret
```

Start frontend:

```bash
npm run dev
```

---

The application will run at:

```
http://localhost:3000
```

---

# Application Flow

```
User Authentication
        ↓
Upload PDF
        ↓
Create Document Entry
        ↓
Extract PDF Content
        ↓
Generate Embeddings
        ↓
Store Vectors in Qdrant
        ↓
Save Document in Library
        ↓
Open Document Chat
        ↓
Ask Questions
        ↓
Retrieve Relevant Chunks
        ↓
Generate Gemini Response
        ↓
Show Answer + Citations
```

---

# API Endpoints

## Upload PDF

### POST `/upload`

Uploads a PDF document, extracts its content, creates embeddings, stores vectors in Qdrant, and saves document metadata.

**Upload Restrictions:**
- Maximum PDF size: 10 MB
- Maximum 10 documents per authenticated user
- Returns HTTP 429 when the document limit is reached
---

## Chat With Document

### POST `/chat`

Sends a question about a specific document and generates an AI response using document-specific RAG retrieval.

---

## Fetch User Documents

### GET `/documents/user/:clerkUserId`

Retrieves all documents uploaded by a specific user for the document library.

---

## Fetch Document Details

### GET `/documents/:documentId`

Retrieves information about a specific uploaded document.

---

## Fetch Chat History

### GET `/chat/:documentId`

Retrieves previous conversations associated with a specific document.

## Delete Document

### DELETE `/documents/:documentId`

Deletes a document belonging to the authenticated user.

The deletion also removes:
- Original PDF file from Amazon S3
- Associated Qdrant vector embeddings
- Document chat history
- Document metadata from MongoDB

Returns a success response when the document is deleted.

![alt text](image-1.png)

![alt text](image-2.png)

![alt text](image-3.png)

![alt text](image-5.png)

![alt text](image-4.png)
