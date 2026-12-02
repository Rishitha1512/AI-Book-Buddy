
const { PDFLoader } = require("@langchain/community/document_loaders/fs/pdf");
const { CharacterTextSplitter } = require("@langchain/textsplitters");
const { getVectorStore, client } = require("../config/qdrant");
const { generateAnswer } = require("../config/gemini");

// Function to load a PDF
const loadPDF = async (filePath) => {
  const loader = new PDFLoader(filePath);
  const docs = await loader.load();

  return docs;
};

const splitDocuments = async (docs) => {
  const splitter = new CharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 50,
  });

  const chunks = await splitter.splitDocuments(docs);

  return chunks;
};

const storeChunks = async (chunks, documentId) => {
  const vectorStore = await getVectorStore();

  // Attach documentId to each chunk's metadata
  const chunksWithMetadata = chunks.map((chunk) => {
    chunk.metadata = {
      ...chunk.metadata,
      documentId: documentId.toString(),
    };

    return chunk;
  });

  await vectorStore.addDocuments(chunksWithMetadata);

  return chunks.length;
};

// Delete all Qdrant chunks belonging to one document
const deleteDocumentChunks = async (documentId) => {
  await client.delete("books", {
    filter: {
      must: [
        {
          key: "metadata.documentId",
          match: {
            value: documentId.toString(),
          },
        },
      ],
    },
    wait: true,
  });

  console.log(`Deleted Qdrant chunks for document: ${documentId}`);
};

const retrieveChunks = async (question, documentId) => {
  const vectorStore = await getVectorStore();

  // Filter Qdrant search strictly to this documentId
  const retriever = vectorStore.asRetriever({
    k: 2,
    filter: documentId
      ? {
          must: [
            {
              key: "metadata.documentId",
              match: {
                value: documentId.toString(),
              },
            },
          ],
        }
      : undefined,
  });

  const docs = await retriever.invoke(question);

  return docs;
};

const askQuestion = async (
  question,
  documentId,
  history = []
) => {
  // 1. Build a search query using recent conversation
  const recentHistory = history
    .slice(-4)
    .map((msg) => `${msg.role}: ${msg.content}`)
    .join("\n");

  const retrievalQuery = recentHistory
    ? `Conversation so far:\n${recentHistory}\n\nCurrent question: ${question}`
    : question;

  // 2. Retrieve relevant chunks from THIS document
  const docs = await retrieveChunks(
    retrievalQuery,
    documentId
  );

  // 3. Combine the retrieved PDF text
  const context = docs
    .map((doc) => doc.pageContent)
    .join("\n\n");

  // 4. Generate an answer using PDF context + conversation history
  const answer = await generateAnswer(
    context,
    question,
    history
  );

  // 5. Create citations
  const citations = docs.map((doc) => {
    const page = doc.metadata?.loc?.pageNumber ?? 1;

    const preview =
      doc.pageContent.length > 150
        ? doc.pageContent.slice(0, 150) + "..."
        : doc.pageContent;

    return {
      page,
      preview,
    };
  });

  return {
    answer,
    citations,
  };
};

module.exports = {
  loadPDF,
  splitDocuments,
  storeChunks,
  deleteDocumentChunks,
  retrieveChunks,
  askQuestion,
};
