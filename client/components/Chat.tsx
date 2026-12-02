"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  FileText,
  User,
  Bot,
  Upload,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertCircle,
} from "lucide-react";

type Citation = {
  page: number;
  preview: string;
};

type Message = {
  role: "assistant" | "user";
  content: string;
  citations?: Citation[];
};

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path
        d="M4 12h15m0 0-5-5m5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClipIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path
        d="M8 12.5 15.5 5a3 3 0 0 1 4.2 4.2L9.4 19.5a5 5 0 1 1-7.1-7.1L13 1.7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ThinkingDots() {
  return (
    <div className="flex gap-1 px-2 py-1">
      <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400" />
    </div>
  );
}

function formatCountdown(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

type ChatProps = {
  documentId?: string;
};

export default function Chat({ documentId }: ChatProps) {
  const router = useRouter();
  const { getToken } = useAuth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [uploadStatus, setUploadStatus] = useState<
    "PROCESSING" | "READY" | ""
  >("");
  const [isLoading, setIsLoading] = useState(false);
  const [openCitation, setOpenCitation] = useState<number | null>(null);

  // Chat rate-limit states
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  // Upload error state
  const [uploadError, setUploadError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isChatBlocked = remainingSeconds > 0;

  // Update the rate-limit countdown every second
  useEffect(() => {
    if (!blockedUntil) return;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((blockedUntil - Date.now()) / 1000)
      );

      setRemainingSeconds(remaining);

      if (remaining === 0) {
        setBlockedUntil(null);
      }
    };

    updateCountdown();

    const interval = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(interval);
  }, [blockedUntil]);

  // Fetch document details
  useEffect(() => {
    async function fetchDocumentDetails() {
      if (!documentId) return;

      try {
        const token = await getToken();

        if (!token) {
          throw new Error("Please sign in to access this document.");
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/documents/${documentId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          const data = await response.json();
          throw new Error(
            data.message || data.error || "Failed to fetch document details."
          );
        }

        const doc = await response.json();

        setUploadedFileName(doc.fileName);
        setUploadStatus("READY");
      } catch (error) {
        console.error("Error fetching document details:", error);
      }
    }

    fetchDocumentDetails();
  }, [documentId, getToken]);

  // Fetch chat history
  useEffect(() => {
    async function fetchChatHistory() {
      if (!documentId) return;

      try {
        const token = await getToken();

        if (!token) {
          throw new Error("Please sign in to access chat history.");
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/chat/${documentId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          const data = await response.json();
          throw new Error(
            data.message || data.error || "Failed to load chat history."
          );
        }

        const data = await response.json();

        setMessages(data.messages || []);
      } catch (error) {
        console.error("Failed loading chat:", error);
      }
    }

    fetchChatHistory();
  }, [documentId, getToken]);

  // Send chat message
  const sendMessage = async () => {
    const text = prompt.trim();

    if (!text || isLoading || isChatBlocked) return;

    setMessages((current) => [
      ...current,
      {
        role: "user",
        content: text,
      },
    ]);

    setPrompt("");

    try {
      setIsLoading(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Please sign in to chat.");
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: text,
            documentId,
          }),
        }
      );

      const data = await response.json();

      // Handle chat rate limit
      if (response.status === 429) {
        setMessages((current) => current.slice(0, -1));

        const retryAfter = Number(data.retryAfter) || 3600;

        setBlockedUntil(Date.now() + retryAfter * 1000);

        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            content:
              data.message ||
              "You've reached your chat limit. Please try again after 1 hour.",
          },
        ]);

        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Failed to send message."
        );
      }

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer,
          citations: data.citations,
        },
      ]);
    } catch (error) {
      console.error(error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong.";

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: errorMessage,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-5rem)] w-full flex-col px-4 py-4 sm:px-6 lg:px-8">
      <section className="flex min-h-0 flex-1 flex-col rounded-[1rem] border border-white/8 bg-black/20 p-3 backdrop-blur-xl">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0];

            if (!file) return;

            setUploadError("");
            setUploadedFileName(file.name);
            setUploadStatus("PROCESSING");

            const formData = new FormData();
            formData.append("pdf", file);

            try {
              const token = await getToken();

              if (!token) {
                throw new Error("Please sign in to upload a PDF.");
              }

              const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/upload`,
                {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                  body: formData,
                }
              );

              const data = await response.json();

              // Handle the 10-document limit
              if (response.status === 429 && data.error === "Document limit reached.") {
                setUploadError(
                  data.message ||
                    "Your library is full! You can store up to 10 documents. Delete a document from your library to upload another."
                );

                setUploadStatus("");
                setUploadedFileName("");

                return;
              }

              if (!response.ok) {
                throw new Error(
                  data.message || data.error || "Upload failed."
                );
              }

              console.log(data);

              setUploadStatus("READY");
              router.replace(`/chat/${data.documentId}`);
            } catch (error) {
              console.error(error);

              setUploadStatus("");
              setUploadedFileName("");

              const errorMessage =
                error instanceof Error
                  ? error.message
                  : "Something went wrong while uploading.";

              setUploadError(errorMessage);
            } finally {
              event.target.value = "";
            }
          }}
        />

        <div className="flex justify-center pb-5 pt-2">
          {uploadedFileName ? (
            <div className="inline-flex items-center gap-3 rounded-full border border-white/12 bg-[#151412] px-5 py-2 text-sm">
              <div className="inline-flex items-center gap-2 text-zinc-100">
                <FileText
                  className="h-5 w-5 text-[#f08a3e]"
                  strokeWidth={1.75}
                />
                <span className="max-w-[180px] truncate font-medium sm:max-w-[300px]">
                  {uploadedFileName}
                </span>
              </div>

              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#f08a3e]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    uploadStatus === "PROCESSING"
                      ? "animate-pulse bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.7)]"
                      : "animate-pulse bg-[#f08a3e] shadow-[0_0_10px_rgba(240,138,62,0.7)]"
                  }`}
                />

                {uploadStatus === "PROCESSING" ? "PROCESSING" : "READY"}
              </div>
            </div>
          ) : null}
        </div>

        {/* Upload error message */}
        {uploadError && (
          <div className="mx-auto mb-4 flex w-full max-w-2xl items-start gap-3 rounded-xl border border-[#f08a3e]/30 bg-[#2b2119] px-4 py-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#f08a3e]" />

            <div className="flex-1">
              <p className="text-sm font-semibold text-[#f4b17d]">
                Upload unsuccessful
              </p>

              <p className="mt-1 text-sm leading-5 text-zinc-300">
                {uploadError}
              </p>

              {uploadError.includes("10 documents") ||
              uploadError.includes("maximum of 10") ? (
                <button
                  type="button"
                  onClick={() => router.push("/library")}
                  className="mt-2 text-sm font-semibold text-[#f4b17d] underline underline-offset-4 transition hover:text-[#ffa55f]"
                >
                  Go to my library
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setUploadError("")}
              className="text-zinc-500 transition hover:text-zinc-200"
              aria-label="Dismiss upload error"
            >
              ×
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto py-3 pr-3 scrollbar-thin">
          {uploadedFileName ? (
            <div className="w-full space-y-3">
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex items-start gap-3 ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="mt-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#151312]">
                      <Bot className="h-4 w-4 text-[#f08a3e]" />
                    </div>
                  )}

                  <div
                    className={`max-w-[min(45rem,100%)] rounded-[0.85rem] border px-4 py-2.5 text-sm leading-6 ${
                      message.role === "user"
                        ? "border-[#8f5f42]/45 bg-[#2b2119] text-[#f8e9dd]"
                        : "border-white/8 bg-[#151312] text-zinc-300"
                    }`}
                  >
                    <p>{message.content}</p>

                    {message.citations?.length ? (
                      <div className="mt-3 space-y-2">
                        {message.citations.map((citation, index) => (
                          <div
                            key={index}
                            className="overflow-hidden rounded-lg border border-[#8f5f42]/45 bg-[#f4b17d]/10"
                          >
                            <button
                              onClick={() =>
                                setOpenCitation(
                                  openCitation === index ? null : index
                                )
                              }
                              className="flex w-full items-center justify-between px-3 py-2 text-left transition hover:bg-white/5"
                            >
                              <span className="text-[11px] uppercase tracking-[0.18em] text-[#f4b17d]">
                                Page {citation.page}
                              </span>

                              {openCitation === index ? (
                                <ChevronUp className="h-4 w-4 text-zinc-400" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-zinc-400" />
                              )}
                            </button>

                            {openCitation === index && (
                              <div className="border-t border-white/10 px-3 py-2">
                                <p className="text-xs leading-5 text-zinc-300">
                                  {citation.preview}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {message.role === "user" && (
                    <div className="mt-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#2b2119]">
                      <User className="h-4 w-4 text-[#f08a3e]" />
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className="flex items-start gap-3">
                  <div className="mt-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#151312]">
                    <Bot className="h-4 w-4 text-[#f08a3e]" />
                  </div>

                  <div className="rounded-[0.85rem] border border-white/8 bg-[#151312] px-4 py-3">
                    <ThinkingDots />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <div className="mb-6 rounded-full border border-white/10 bg-[#151312] p-5">
                <Upload
                  className="h-10 w-10 text-zinc-600"
                  strokeWidth={1.6}
                />
              </div>

              <h2 className="text-xl font-medium text-zinc-300">
                No book uploaded
              </h2>

              <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-500">
                Upload a PDF to start asking questions and exploring your
                document.
              </p>
            </div>
          )}
        </div>

        <div className="shrink-0 pt-3">
          <div className="w-full">
            {isChatBlocked && (
              <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#f08a3e]/30 bg-[#2b2119] px-4 py-3">
                <Clock className="h-5 w-5 shrink-0 text-[#f08a3e]" />

                <div>
                  <p className="text-sm font-medium text-[#f4b17d]">
                    Chat limit reached
                  </p>

                  <p className="mt-1 text-xs text-zinc-400">
                    You can chat again in{" "}
                    <span className="font-semibold tabular-nums text-[#f4b17d]">
                      {formatCountdown(remainingSeconds)}
                    </span>
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-end gap-3 rounded-[1.2rem] border border-white/8 bg-[#141311]/90 px-4 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.22)]">
              <button
                type="button"
                onClick={() => {
                  setUploadError("");
                  fileInputRef.current?.click();
                }}
                disabled={uploadStatus === "PROCESSING"}
                className={`mb-1 inline-flex h-10 w-10 items-center justify-center rounded-full transition duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${
                  !uploadedFileName
                    ? "border border-[#f08a3e]/70 text-[#f08a3e] shadow-[0_0_18px_rgba(240,138,62,0.35)]"
                    : "border border-white/8 text-zinc-500 hover:border-white/15 hover:text-zinc-300"
                }`}
                aria-label="Attach file"
              >
                <ClipIcon />
              </button>

              <label className="flex-1">
                <span className="sr-only">Ask anything</span>

                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  disabled={isChatBlocked}
                  rows={1}
                  placeholder={
                    isChatBlocked
                      ? "Chat limit reached. Please wait..."
                      : "Ask about a PDF once you upload one..."
                  }
                  className="min-h-12 w-full resize-none bg-transparent py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>

              <button
                type="button"
                onClick={sendMessage}
                disabled={isLoading || !prompt.trim() || isChatBlocked}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl bg-[#f08a3e] text-black transition duration-300 hover:scale-[1.03] hover:bg-[#ffa55f] disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Send message"
              >
                <SendIcon />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
