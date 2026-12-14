
# Low-Level Design (LLD)
# AI Book Buddy

## 1. Introduction

This document describes the internal implementation of AI Book Buddy, including backend modules, API contracts, database models, authentication, PDF processing, vector retrieval, and chat generation.

The system uses a Retrieval-Augmented Generation (RAG) pipeline to answer questions using information extracted from user-uploaded PDF documents.

## 2. Project Structure

The repository is organized into two main applications:

```text
AI-Book-Buddy/
│
├── client/
│   ├── app/
│   ├── components/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── server/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── index.js
│   ├── package.json
│   └── ...
│
└── README.md
```

The exact source-file organization may vary as the project evolves.

## 3. Backend Module Design

### 3.1 Express Server

The Express server is responsible for:

- Initializing the backend application.
- Configuring middleware.
- Connecting to MongoDB.
- Registering API routes.
- Handling incoming HTTP requests.
- Returning API responses.

### 3.2 Authentication Middleware

Authentication is handled using Clerk.

Responsibilities:

1. Read the authentication token from the incoming request.
2. Verify the token using the configured Clerk authentication integration.
3. Extract the authenticated user's identifier.
4. Attach the identifier to the request object.
5. Reject unauthenticated requests.

The backend uses the authenticated user identifier rather than trusting a user ID supplied in the request body.

Conceptual middleware flow:

```javascript
async function requireAuth(req, res, next) {
    // Verify the incoming Clerk token.
    // Extract the authenticated user's ID.
    // Attach it to req.clerkUserId.
    // Continue to the protected route.
}
```

This is a conceptual representation of the middleware behavior, not a replacement for the actual project implementation.

### 3.3 Upload Module

The upload module handles incoming PDF files.

Responsibilities:

- Accept multipart/form-data requests.
- Process files using Multer.
- Validate the uploaded file.
- Extract PDF text.
- Initiate document processing.
- Save document metadata.
- Return the processing result.

### 3.4 PDF Processing Module

The PDF processing module performs the following operations:

1. Read the uploaded PDF.
2. Extract text from the document.
3. Preserve page information.
4. Split text into chunks.
5. Generate embeddings for each chunk.
6. Prepare vector records.
7. Store the records in Qdrant.

Each chunk should retain enough metadata to identify its original document and page.

### 3.5 Embedding Module

The embedding module converts text chunks into numerical vector representations using the configured Gemini embedding integration.

Input:

- Extracted document chunks.

Output:

- Vector embeddings corresponding to the input chunks.

The generated vectors are stored in Qdrant for semantic similarity search.

### 3.6 Retrieval Module

The retrieval module finds document chunks relevant to a user's question.

Processing steps:

1. Receive the user's question.
2. Convert the question into an embedding.
3. Search Qdrant using vector similarity.
4. Apply document-specific and user-specific filters.
5. Retrieve the most relevant chunks.
6. Return chunk content and metadata.

The retrieval process must be scoped to the selected document.

### 3.7 Chat Module

The chat module coordinates question answering.

Responsibilities:

- Receive the user's question.
- Validate the requested document.
- Verify document ownership.
- Retrieve relevant chunks.
- Construct the prompt.
- Call Google Gemini.
- Process the generated response.
- Prepare source citations.
- Save the conversation.
- Return the response to the frontend.

### 3.8 Document Module

The document module handles document-related database operations.

Responsibilities:

- Create document metadata records.
- Retrieve documents belonging to a user.
- Retrieve individual document details.
- Verify document ownership.
- Support document-specific chat access.

### 3.9 Chat History Module

The chat history module manages stored conversations.

Responsibilities:

- Save user messages.
- Save AI responses.
- Associate messages with documents.
- Retrieve previous conversations.
- Restore the chat when a document is reopened.

## 4. API Design

All protected endpoints require a valid Clerk authentication token.

### 4.1 Upload PDF

**Endpoint**

`POST /upload`

**Purpose**

Uploads a PDF, processes its contents, generates embeddings, and stores document information.

**Request**

Content-Type: `multipart/form-data`

Fields:

- `file`: PDF document

Authentication:

- Clerk authentication token.

**Processing**

1. Verify authentication.
2. Read the uploaded file.
3. Validate the PDF.
4. Extract text and page information.
5. Split extracted text into chunks.
6. Generate embeddings.
7. Store vectors and metadata in Qdrant.
8. Save document metadata in MongoDB.
9. Return the upload result.

**Illustrative success response**

```json
{
  "message": "Document uploaded successfully",
  "document": {
    "_id": "document_id",
    "fileName": "sample.pdf",
    "pages": 25
  }
}
```

### 4.2 Chat With Document

**Endpoint**

`POST /chat`

**Purpose**

Accepts a question and generates an answer using information retrieved from the selected PDF.

**Illustrative request**

```json
{
  "documentId": "document_id",
  "question": "What are the main concepts discussed in this document?"
}
```

**Processing**

1. Verify authentication.
2. Validate the document identifier.
3. Check document ownership.
4. Retrieve relevant chunks from Qdrant.
5. Construct a context-aware prompt.
6. Send the prompt to Google Gemini.
7. Process the generated answer.
8. Attach source citations.
9. Store the question and response.
10. Return the answer.

**Illustrative success response**

```json
{
  "answer": "The document discusses the main concepts...",
  "citations": [
    {
      "page": 4,
      "text": "Relevant extracted document content..."
    }
  ]
}
```

### 4.3 Fetch User Documents

**Endpoint**

`GET /documents/user/:clerkUserId`

**Purpose**

Retrieves documents belonging to the authenticated user.

**Processing**

1. Verify authentication.
2. Identify the authenticated user.
3. Ensure the requested user identifier matches the authenticated user, if the route uses a user ID parameter.
4. Query MongoDB for the user's documents.
5. Return document metadata.

**Illustrative response**

```json
{
  "documents": [
    {
      "_id": "document_id",
      "fileName": "sample.pdf",
      "pages": 25,
      "uploadedAt": "2026-12-14T10:00:00.000Z"
    }
  ]
}
```

### 4.4 Fetch Document Details

**Endpoint**

`GET /documents/:documentId`

**Purpose**

Retrieves metadata for a specific document.

**Processing**

1. Verify authentication.
2. Find the document using its identifier.
3. Verify ownership.
4. Return document metadata.

### 4.5 Fetch Chat History

**Endpoint**

`GET /chat/:documentId`

**Purpose**

Retrieves previous messages associated with a document.

**Processing**

1. Verify authentication.
2. Verify document ownership.
3. Find the chat associated with the document.
4. Return stored messages.

**Illustrative response**

```json
{
  "messages": [
    {
      "role": "user",
      "content": "What is this document about?"
    },
    {
      "role": "assistant",
      "content": "This document discusses..."
    }
  ]
}
```

Note: The response examples describe the intended API contract. Confirm exact field names and response structures against the current route implementations before treating them as fixed contracts.

## 5. Database Design

The application uses MongoDB for document metadata and chat history.

### 5.1 Document Model

The document model stores information about uploaded PDFs.

**Fields**

| Field | Type | Description |
|---|---|---|
| clerkUserId | String | Authenticated user's Clerk ID |
| fileName | String | Original PDF file name |
| pages | Number | Number of pages |
| uploadedAt | Date | Upload timestamp |

**Conceptual document**

```json
{
  "_id": "document_id",
  "clerkUserId": "user_id",
  "fileName": "sample.pdf",
  "pages": 25,
  "uploadedAt": "2026-12-14T10:00:00.000Z"
}
```

### 5.2 Chat Model

The chat model stores conversation history associated with a document.

**Fields**

| Field | Type | Description |
|---|---|---|
| documentId | ObjectId | Associated document |
| messages | Array | Conversation messages |
| messages.role | String | User or assistant |
| messages.content | String | Message content |
| messages.citations | Array | Source references, where stored |

**Conceptual document**

```json
{
  "_id": "chat_id",
  "documentId": "document_id",
  "messages": [
    {
      "role": "user",
      "content": "Explain the main idea."
    },
    {
      "role": "assistant",
      "content": "The main idea is...",
      "citations": [
        {
          "page": 3,
          "text": "Relevant source text..."
        }
      ]
    }
  ]
}
```

The actual schema may use a different citation structure depending on the implementation.

## 6. Qdrant Vector Data Design

Qdrant stores embeddings generated from document chunks.

Each stored point consists of:

### Vector

The numerical embedding generated from a text chunk.

### Payload

The metadata associated with the vector.

Conceptual payload:

```json
{
  "documentId": "document_id",
  "clerkUserId": "user_id",
  "page": 3,
  "text": "Extracted text from this page..."
}
```

The document identifier is used to restrict retrieval to the selected PDF.

The page number allows the application to generate source citations.

## 7. RAG Processing Logic

### 7.1 Document Ingestion

```text
Input: Uploaded PDF

1. Extract text from PDF.
2. Preserve page-level information.
3. Split extracted text into chunks.
4. Generate embeddings for each chunk.
5. Create Qdrant points with metadata.
6. Store points in Qdrant.
7. Save document metadata in MongoDB.

Output: Processed document available for chat.
```

### 7.2 Question Answering

```text
Input:
- Document ID
- User question
- Authenticated user ID

1. Verify the user's authentication.
2. Verify document ownership.
3. Generate an embedding for the question.
4. Search Qdrant for similar vectors.
5. Filter results by document ID and user ID.
6. Retrieve relevant text chunks.
7. Build a prompt using the question and retrieved context.
8. Send the prompt to Google Gemini.
9. Receive the generated answer.
10. Prepare citations from retrieved chunk metadata.
11. Save the conversation in MongoDB.
12. Return the answer and citations.

Output:
- AI-generated answer
- Supporting source citations
```

## 8. Prompt Construction

The prompt should contain:

- A system instruction describing the assistant's role.
- Retrieved document context.
- The user's question.
- Instructions to answer using the supplied context.

Conceptual prompt:

```text
You are an assistant that answers questions about uploaded documents.

Use the provided document context to answer the user's question.

If the answer cannot be found in the provided context,
clearly state that the document does not contain enough information.

Document Context:
{retrieved_chunks}

User Question:
{question}

Provide a clear and relevant answer.
```

The application should avoid presenting unsupported information as though it came from the uploaded document.

## 9. Error Handling

| Scenario | Expected Handling |
|---|---|
| Missing authentication | Return 401 Unauthorized |
| Invalid authentication | Reject the request |
| Missing PDF | Return a validation error |
| Unsupported file type | Reject the upload |
| PDF extraction failure | Return a processing error |
| Embedding generation failure | Stop processing and report failure |
| Qdrant unavailable | Return a retrieval or processing error |
| MongoDB unavailable | Return a database error |
| Document not found | Return 404 Not Found |
| Document belongs to another user | Return 403 Forbidden |
| Gemini API failure | Return an AI generation error |
| No relevant chunks found | Return an appropriate insufficient-context response |

Errors should not expose API keys, database credentials, stack traces, or internal infrastructure details to users.

## 10. Security Considerations

- All protected endpoints must verify Clerk authentication.
- The backend must derive the user ID from verified authentication information.
- Never trust a user ID supplied by the frontend as proof of identity.
- Verify document ownership before reading document data or chat history.
- Apply user and document filters during vector retrieval.
- Validate uploaded files before processing.
- Keep external service credentials in environment variables.
- Avoid exposing internal error details in API responses.

## 11. Configuration

The application uses environment variables for external service configuration.

### Backend

```env
PORT=5000
GOOGLE_API_KEY=your_gemini_api_key
QDRANT_URL=your_qdrant_url
QDRANT_API_KEY=your_qdrant_api_key
MONGO_URI=your_mongodb_connection_string
```

### Frontend

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
```

Never commit actual credentials to version control.

## 12. Future Improvements

- Enforce a maximum PDF upload size.
- Add request-rate limiting for AI chat requests.
- Introduce background processing for large documents.
- Add retries for temporary failures from external services.
- Implement cleanup of Qdrant vectors when a document is deleted.
- Add improved retrieval techniques such as hybrid search and reranking.
- Add automated tests for authentication, uploads, retrieval, and chat.
