
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(
  process.env.GOOGLE_API_KEY
);

const chatModel = genAI.getGenerativeModel({
  model: "gemini-2.5-flash",
});

const generateAnswer = async (
  context,
  question,
  history = []
) => {
  // Convert previous messages into readable conversation text
  const conversationHistory = history.length
    ? history
        .map(
          (msg) =>
            `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`
        )
        .join("\n")
    : "No previous conversation.";

  const prompt = `
You are BookBuddy, an assistant that answers questions about uploaded documents.

Previous conversation:
${conversationHistory}

Retrieved document context:
${context}

Current question:
${question}

Instructions:
- Answer the current question using the retrieved document context.
- Use previous conversation to understand follow-up questions
  and references such as "he", "she", "it", or "that".
- Treat the retrieved document context as the source of factual answers.
- Do not assume an earlier assistant answer is correct unless
  it is supported by the retrieved document context.
- If the retrieved context does not contain the answer,
  say that you could not find the answer in the uploaded document.
- Keep the answer clear and concise.
`;

  const result = await chatModel.generateContent(prompt);

  return result.response.text();
};

module.exports = {
  generateAnswer,
};
