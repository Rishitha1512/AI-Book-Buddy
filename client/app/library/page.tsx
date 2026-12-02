"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  FileText,
  BookOpen,
  Calendar,
  Inbox,
  Loader2,
  Trash2,
} from "lucide-react";
import { UserButton, useUser, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import Image from "next/image";

export type Document = {
  id: string;
  title: string;
  pages: number;
  date: string;
  type: "book" | "paper";
};

interface MongoDocument {
  _id: string;
  clerkUserId: string;
  fileName: string;
  pages?: number;
  uploadedAt: string;
}

function DocumentCard({
  doc,
  onDelete,
  isDeleting,
}: {
  doc: Document;
  onDelete: (documentId: string) => void;
  isDeleting: boolean;
}) {
  const Icon = doc.type === "book" ? BookOpen : FileText;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] transition-colors hover:border-[#f4b17d]/30">
      <div className="flex h-48 items-center justify-center border-b border-white/5 bg-white/[0.03]">
        <Icon
          className="h-14 w-14 text-[#f4b17d]/40"
          strokeWidth={1.5}
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="line-clamp-2 font-semibold leading-snug text-zinc-100">
            {doc.title}
          </h3>

          <div className="mt-3 flex items-center gap-2 text-sm text-zinc-400">
            <FileText className="h-4 w-4" />
            <span>
              {doc.pages} {doc.pages === 1 ? "Page" : "Pages"}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2 text-sm text-zinc-400">
            <Calendar className="h-4 w-4" />
            <span>{doc.date}</span>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
          <Link
            href={`/chat/${doc.id}`}
            className="text-sm font-semibold tracking-wide text-[#f4b17d] transition-colors hover:text-[#f9c69a]"
          >
            OPEN ARCHIVE
          </Link>

          <button
            type="button"
            onClick={() => onDelete(doc.id)}
            disabled={isDeleting}
            aria-label={`Delete ${doc.title}`}
            title="Delete document"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-400/20 bg-red-400/5 text-red-300 transition-colors hover:border-red-400/40 hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function AddDocumentCard() {
  return (
    <Link
      href="/chat"
      className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-[#f4b17d]/30 bg-white/[0.01] py-16 transition-colors hover:border-[#f4b17d]/60 hover:bg-white/[0.02]"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/5">
        <Plus className="h-6 w-6 text-[#f4b17d]" />
      </span>

      <span className="text-sm font-semibold tracking-wide text-zinc-200">
        ADD DOCUMENT
      </span>
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/5">
        <Inbox className="h-7 w-7 text-[#f4b17d]/50" />
      </span>

      <h3 className="mt-4 font-semibold text-zinc-200">
        No documents yet
      </h3>

      <p className="mt-1 max-w-sm text-sm text-zinc-500">
        Upload your first manuscript or paper to start building your archive.
      </p>
    </div>
  );
}

export default function DocumentsPage() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(
    null
  );

  useEffect(() => {
    async function fetchDocuments() {
      if (!isLoaded) return;

      if (!user?.id) {
        setLoading(false);
        setError("Please sign in to view your library.");
        return;
      }

      try {
        setLoading(true);
        setError("");

        const token = await getToken();

        if (!token) {
          throw new Error("Please sign in again to access your library.");
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/documents/user/${user.id}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || data.error || "Failed to fetch documents."
          );
        }

        const mappedDocs: Document[] = (data as MongoDocument[]).map(
          (doc) => ({
            id: doc._id,
            title: doc.fileName,
            pages: doc.pages ?? 0,
            date: new Date(doc.uploadedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
            type: doc.fileName.toLowerCase().endsWith(".pdf")
              ? "paper"
              : "book",
          })
        );

        setDocuments(mappedDocs);
      } catch (error) {
        console.error("Failed to fetch documents:", error);

        setError(
          error instanceof Error
            ? error.message
            : "Something went wrong while loading your library."
        );
      } finally {
        setLoading(false);
      }
    }

    fetchDocuments();
  }, [user?.id, isLoaded, getToken]);

  async function handleDelete(documentId: string) {
    const documentToDelete = documents.find(
      (doc) => doc.id === documentId
    );

    if (!documentToDelete) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${documentToDelete.title}"?\n\nThis will permanently delete the document, its chat history, and its stored AI data.`
    );

    if (!confirmed) return;

    try {
      setDeletingDocumentId(documentId);
      setDeleteError("");

      const token = await getToken();

      if (!token) {
        throw new Error("Please sign in again to delete this document.");
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/documents/${documentId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Failed to delete document."
        );
      }

      // Remove the deleted document from the library
      setDocuments((currentDocuments) =>
        currentDocuments.filter((doc) => doc.id !== documentId)
      );
    } catch (error) {
      console.error("Failed to delete document:", error);

      setDeleteError(
        error instanceof Error
          ? error.message
          : "Something went wrong while deleting the document."
      );
    } finally {
      setDeletingDocumentId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#0b0a09] text-zinc-100">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <Link
          href="/"
          className="inline-flex items-center gap-3 text-xl font-semibold tracking-tight text-[#f4b17d]"
        >
          <Image
            src="/screen.png"
            alt="BookBuddy logo"
            width={36}
            height={36}
            className="rounded-md border border-white/10"
          />

          <span>BookBuddy</span>
        </Link>

        <UserButton />
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="text-2xl font-bold text-zinc-100">
          My Documents
        </h1>

        <p className="mt-2 max-w-2xl text-zinc-400">
          A premium curated archive of your personal library. Access, search,
          and manage your uploaded manuscripts and papers.
        </p>

        {!loading && !error && (
          <p className="mt-4 text-sm text-zinc-500">
            {documents.length} {documents.length === 1 ? "document" : "documents"} in your library
          </p>
        )}

        {deleteError && (
          <div className="mt-5 rounded-xl border border-red-400/20 bg-red-400/5 px-4 py-3">
            <p className="text-sm text-red-300">{deleteError}</p>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            <div className="col-span-full flex justify-center py-20 text-[#f4b17d]">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : error ? (
            <div className="col-span-full rounded-2xl border border-red-400/20 bg-red-400/5 px-6 py-10 text-center">
              <p className="text-sm text-red-300">{error}</p>
            </div>
          ) : documents.length === 0 ? (
            <>
              <EmptyState />
              <AddDocumentCard />
            </>
          ) : (
            <>
              {documents.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  onDelete={handleDelete}
                  isDeleting={deletingDocumentId === doc.id}
                />
              ))}

              <AddDocumentCard />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
