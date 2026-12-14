# High-Level Design (HLD)
# AI Book Buddy

## 1. Introduction

AI Book Buddy is a full-stack application that allows users to upload PDF documents and ask questions about their contents.

The system follows a Retrieval-Augmented Generation (RAG) architecture. It combines document processing, vector embeddings, semantic retrieval, and large language model generation to provide contextual answers with source citations.

## 2. System Architecture

The application consists of the following major components:

1. Frontend Application
2. Backend API Server
3. Authentication Service
4. PDF Processing Pipeline
5. Vector Database
6. AI Generation Service
7. Metadata and Chat Database

### Architecture Diagram

```mermaid
flowchart TD
    U[User] --> FE[Next.js Frontend]
    FE --> CL[Clerk Authentication]
    FE --> API[Express Backend API]

    API --> AUTH[Authentication Middleware]
    AUTH --> UP[PDF Upload and Processing]
    AUTH --> CHAT[Chat and Retrieval Service]
    AUTH --> DOC[Document Service]

    UP --> PDF[PDF Text Extraction]
    PDF --> CHUNK[Text Chunking]
    CHUNK --> EMB[Gemini Embeddings]
    EMB --> Q[(Qdrant Vector Database)]
    UP --> M[(MongoDB)]

    CHAT --> Q
    Q --> RET[Relevant Document Chunks]
    RET --> GEM[Google Gemini]
    GEM --> RESP[Answer and Citations]
    RESP --> M
    RESP --> FE

    DOC --> M
    M --> FE
```

## 3. Technology Stack

### 3.1 Frontend

| Technology | Responsibility |
|---|---|
| Next.js | Frontend application and routing |
| React | Component-based UI |
| TypeScript | Static typing |
| Tailwind CSS | Styling and responsive layouts |
| Clerk | User authentication UI and session management |
| Lucide React | Icons |

### 3.2 Backend

| Technology | Responsibility |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | REST API server |
| LangChain | Document processing and RAG integration |
| Multer | Multipart PDF upload handling |
| pdf-parse | PDF text extraction |

### 3.3 AI and Retrieval

| Technology | Responsibility |
|---|---|
| Google Gemini API | Contextual answer generation |
| Gemini Embeddings | Text embedding generation |
| Qdrant Cloud | Vector storage and similarity search |
| LangChain | Integration of document and retrieval components |

### 3.4 Data Storage

| Technology | Responsibility |
|---|---|
| MongoDB | Document metadata and chat history |
| Qdrant | Document chunk embeddings and retrieval metadata |

### 3.5 Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Vector Database | Qdrant Cloud |
| Metadata Database | MongoDB |

## 4. Major System Components

### 4.1 Frontend Application

The frontend is developed using Next.js, React, TypeScript, and Tailwind CSS.

Responsibilities:

- Display the application interface.
- Authenticate users through Clerk.
- Allow PDF uploads.
- Display the user's document library.
- Provide the document chat interface.
- Display AI-generated responses and citations.
- Retrieve and display previous conversations.
- Communicate with backend REST APIs.

The frontend sends authenticated requests to the backend using the user's authentication token.

### 4.2 Authentication Component

Clerk manages user authentication.

Responsibilities:

- Handle user sign-in and sign-up.
- Maintain authenticated user sessions.
- Provide authentication tokens to the frontend.
- Allow the backend to verify user identity.

The backend authentication middleware verifies incoming requests and attaches the authenticated user's identifier to the request.

### 4.3 Backend API Server

The backend is built using Node.js and Express.js.

Responsibilities:

- Receive requests from the frontend.
- Verify authentication.
- Handle PDF uploads.
- Coordinate document processing.
- Communicate with MongoDB and Qdrant.
- Retrieve relevant document chunks.
- Call Google Gemini.
- Return generated answers and citations.
- Store and retrieve chat history.

### 4.4 PDF Processing Component

The PDF processing component converts uploaded PDF files into searchable text chunks.

Processing pipeline:

1. Receive the uploaded PDF.
2. Extract text and page information.
3. Split the extracted text into smaller chunks.
4. Generate embeddings for each chunk.
5. Store embeddings and metadata in Qdrant.
6. Save document metadata in MongoDB.

### 4.5 Vector Database

Qdrant stores vector embeddings generated from document chunks.

Each vector record is associated with metadata such as:

- Document identifier
- User identifier
- Page number
- Extracted text or chunk content

Qdrant performs semantic similarity search to retrieve chunks relevant to a user's question.

Document and user filters are used to keep retrieval scoped to the authorized document.

### 4.6 AI Generation Component

Google Gemini generates answers using the retrieved document context.

Responsibilities:

- Receive the user's question.
- Receive relevant document chunks.
- Generate an answer grounded in the supplied context.
- Return the answer for display.
- Support source references using retrieved chunk metadata.

The application uses RAG so that answers can be based on uploaded documents rather than relying only on the model's general knowledge.

### 4.7 MongoDB Database

MongoDB stores application-level information.

It maintains:

- Document metadata
- User-to-document relationships
- Chat conversations
- User messages
- AI responses
- Citation information where stored with conversation messages

### 4.8 Chat History Component

The chat history component allows users to continue conversations associated with previously uploaded documents.

Responsibilities:

- Save user questions.
- Save AI-generated responses.
- Associate conversations with document identifiers.
- Retrieve previous messages.
- Restore the conversation when a document is reopened.

## 5. Data Flow

### 5.1 Document Upload Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Next.js Frontend
    participant API as Express API
    participant Auth as Clerk Verification
    participant PDF as PDF Processor
    participant AI as Gemini Embeddings
    participant Q as Qdrant
    participant DB as MongoDB

    User->>FE: Select and upload PDF
    FE->>API: POST /upload with authentication
    API->>Auth: Verify user token
    Auth-->>API: Authenticated user
    API->>PDF: Process uploaded PDF
    PDF->>PDF: Extract text and page information
    PDF->>PDF: Split text into chunks
    PDF->>AI: Generate embeddings
    AI-->>PDF: Return embeddings
    PDF->>Q: Store vectors and metadata
    PDF->>DB: Save document metadata
    API-->>FE: Upload result
    FE-->>User: Display document in library
```

### 5.2 Question and Answer Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Next.js Frontend
    participant API as Express API
    participant Q as Qdrant
    participant AI as Google Gemini
    participant DB as MongoDB

    User->>FE: Ask question about document
    FE->>API: POST /chat
    API->>API: Verify authentication and ownership
    API->>Q: Search relevant chunks
    Q-->>API: Return relevant chunks
    API->>AI: Send question and retrieved context
    AI-->>API: Generate contextual answer
    API->>DB: Save question and response
    API-->>FE: Answer with citations
    FE-->>User: Display answer and sources
```

## 6. Data Storage Design

The application uses two different databases because document metadata and semantic vector search have different storage requirements.

### MongoDB

Stores structured application data.

**Document collection**

- Document ID
- Clerk user ID
- File name
- Page count
- Upload timestamp

**Chat collection**

- Chat ID
- Document ID
- Message history
- Message roles
- Message content
- Citation information where applicable

### Qdrant

Stores vector representations of document chunks.

Each point contains:

- Vector embedding
- Document identifier
- User identifier
- Page number
- Chunk content or associated payload

## 7. Security Architecture

- Clerk handles authentication.
- Backend middleware verifies authentication tokens.
- User identity is derived from verified authentication information.
- Document ownership is checked before document access.
- Retrieval is restricted to the selected document.
- API keys and database credentials are maintained in environment variables.
- Frontend requests must not be trusted as the source of user identity.

## 8. Error Handling

The application should handle:

- Invalid PDF uploads.
- Missing or invalid authentication tokens.
- Unauthorized document access.
- PDF text extraction failures.
- Embedding generation failures.
- Qdrant connection or retrieval failures.
- MongoDB connection failures.
- Gemini API errors.
- Empty or irrelevant retrieval results.

Errors should be returned in a consistent API response format and displayed appropriately in the frontend.

## 9. Deployment Architecture

The frontend and backend are deployed independently.

- Next.js frontend is deployed on Vercel.
- Express backend is deployed on Render.
- MongoDB stores application metadata and conversations.
- Qdrant Cloud stores vector embeddings.

The frontend communicates with the backend using the configured API base URL.

Environment-specific credentials and service URLs are configured through deployment environment variables.

## 10. Future Architectural Improvements

- Introduce a background job queue for large PDF processing tasks.
- Add retry mechanisms for failed embedding and vector storage operations.
- Implement request-rate limiting.
- Add document deletion workflows that clean up both MongoDB and Qdrant.
- Introduce hybrid retrieval and reranking.
- Add monitoring and structured logging.
