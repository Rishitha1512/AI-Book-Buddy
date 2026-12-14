
# Product Requirements Document (PRD)
# AI Book Buddy

## 1. Product Overview

**AI Book Buddy** is an AI-powered PDF assistant that allows users to upload PDF documents and interact with their contents through natural-language conversations.

The application uses Retrieval-Augmented Generation (RAG) to retrieve relevant information from uploaded documents and generate contextual answers using Google Gemini. Answers include source citations containing page references and retrieved text previews so users can verify the information against the original document.

The product is designed to make reading, researching, and understanding lengthy documents easier.

## 2. Problem Statement

Users often work with lengthy books, research papers, academic notes, and other PDF documents. Finding specific information in these documents manually can be time-consuming.

Traditional keyword searches may not understand the meaning or context of a question. General-purpose AI chatbots may also generate answers that are not supported by the user's actual document.

AI Book Buddy addresses these problems by allowing users to ask questions directly about their uploaded PDFs and receive document-grounded answers with source references.

## 3. Product Goals

- Allow users to upload and manage PDF documents.
- Extract and process text from uploaded PDFs automatically.
- Enable natural-language conversations with individual documents.
- Generate context-aware answers using document-specific retrieval.
- Display source citations so users can verify generated answers.
- Preserve document metadata and conversation history.
- Ensure users can access only their own documents and conversations.

## 4. Target Users

### Students
Students who need to understand textbooks, lecture notes, academic material, and study resources.

### Researchers
Researchers who need to find information within lengthy papers and technical documents.

### Professionals
Professionals who regularly work with reports, manuals, and documentation.

### General Readers
Users who want to ask questions about books and other PDF documents without manually searching through every page.

## 5. Functional Requirements

### FR-01: User Authentication

- Users must be able to authenticate through Clerk.
- Authenticated users must have access to their own document library.
- The backend must identify users using verified authentication information.
- Users must not be able to access documents belonging to other users.

### FR-02: PDF Upload

- Authenticated users must be able to upload PDF documents.
- The backend must accept and process PDF files.
- The application must extract the text content and page information.
- The application must create document metadata.
- The uploaded document must be associated with the authenticated user.
- Invalid or unsupported files must be rejected.

### FR-03: PDF Processing

- Extract text from uploaded PDF documents.
- Divide extracted text into smaller chunks.
- Generate vector embeddings for the chunks.
- Store the embeddings and relevant metadata in Qdrant.
- Preserve page information to support source citations.

### FR-04: Document Library

- Users must be able to view previously uploaded documents.
- The library must display document metadata, including:
  - File name
  - Upload date
  - Number of pages
- Users must be able to open a previously uploaded document.
- Users must be able to continue conversations associated with a document.

### FR-05: AI Chat

- Users must be able to submit natural-language questions about a selected document.
- The backend must retrieve relevant chunks from that document.
- Retrieved content must be passed to Google Gemini as context.
- The generated response must be based on the selected document's retrieved content.
- The response must be displayed in the chat interface.

### FR-06: Document-Specific Retrieval

- Retrieval must be restricted to the selected document.
- Information from unrelated uploaded documents must not be mixed into the response.
- The system must use semantic similarity search to identify relevant chunks.

### FR-07: Source Citations

- AI responses must include supporting source references when available.
- Citations must include page numbers.
- Citations must include a preview of the retrieved text.
- Users must be able to use these references to verify generated answers.

### FR-08: Chat History

- Conversations must be associated with their respective documents.
- User questions and AI responses must be stored.
- Users must be able to retrieve previous conversations.
- Users must be able to continue a previous conversation after reopening a document.

## 6. Non-Functional Requirements

### Performance
- PDF processing and retrieval should complete within a reasonable time.
- Vector search should retrieve relevant chunks efficiently.
- The interface should provide feedback during upload and processing.

### Security
- Authentication must be verified on the backend.
- Document ownership must be checked before accessing document data.
- API keys and database credentials must be stored in environment variables.
- Sensitive credentials must never be exposed in frontend code or committed to the repository.

### Reliability
- The application should handle invalid uploads and processing failures gracefully.
- Database operations should preserve document and conversation consistency.
- Errors from external services should not crash the entire application.

### Scalability
- The architecture should support additional users and documents.
- Vector storage should support semantic retrieval across large document collections.
- Document processing should be designed so that background processing can be introduced later if required.

### Usability
- Users should be able to upload a document and start chatting with minimal steps.
- The document library should make previously uploaded files easy to access.
- Answers and citations should be presented clearly.

## 7. User Workflow

1. User opens AI Book Buddy.
2. User signs in through Clerk.
3. User uploads a PDF document.
4. Backend validates and processes the PDF.
5. Text is extracted and divided into chunks.
6. Embeddings are generated and stored in Qdrant.
7. Document metadata is saved in MongoDB.
8. The document appears in the user's library.
9. User opens the document and asks a question.
10. Backend retrieves relevant chunks from Qdrant.
11. Retrieved context is sent to Google Gemini.
12. Gemini generates a contextual answer.
13. The answer and source citations are returned to the frontend.
14. The conversation is saved and can be reopened later.

## 8. External Dependencies

| Dependency | Purpose |
|---|---|
| Clerk | User authentication |
| Google Gemini API | AI response generation and embeddings |
| Qdrant Cloud | Vector storage and semantic search |
| MongoDB | Document metadata and chat history |
| Vercel | Frontend deployment |
| Render | Backend deployment |

## 9. Out of Scope

The following are not part of the current product scope:

- Editing PDF documents.
- Generating or exporting modified PDF files.
- Collaborative document editing.
- Real-time collaboration between multiple users.
- Searching the public internet for answers.
- Supporting file formats other than PDF.
- Training a custom large language model.

## 10. Success Criteria

The product is considered successful when:

- Authenticated users can upload PDF documents.
- Uploaded PDFs are processed and indexed successfully.
- Users can ask questions about a selected document.
- Responses are generated using retrieved document context.
- Responses provide source references when available.
- Users can view their document library.
- Previous conversations can be restored.
- Users cannot access another user's private documents or conversations.

## 11. Future Enhancements

- Add configurable file-size and page-count limits.
- Introduce background PDF processing for large documents.
- Add request-rate limiting to protect external AI services.
- Support additional document formats.
- Improve retrieval using hybrid search and reranking.
- Allow users to delete uploaded documents and associated vectors.
- Add conversation titles and improved chat organization.
