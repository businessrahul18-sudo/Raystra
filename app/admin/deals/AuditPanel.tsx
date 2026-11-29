
"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type AuditLog = {
  id: string;
  order_id: string;
  actor_id: string | null;
  action: string;
  old_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
};

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

export default function AuditPanel({ orderId }: { orderId: string }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        throw new Error("Admin session nahi mili. Dobara login karo.");
      }

      const response = await fetch(
        `/api/admin/deals/audit?order_id=${encodeURIComponent(orderId)}`,
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Audit history load nahi hui.");
      }

      setLogs(Array.isArray(result.logs) ? result.logs : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected error."
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  async function addNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedNote = note.trim();

    if (!trimmedNote || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        throw new Error("Admin session nahi mili. Dobara login karo.");
      }

      const response = await fetch("/api/admin/deals/audit", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          order_id: orderId,
          action: "note_added",
          note: trimmedNote,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Note save nahi hua.");
      }

      setNote("");
      setMessage("Admin note successfully saved.");
      await loadLogs();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected error."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="audit-panel">
      <style jsx>{`
        .audit-panel {
          margin-top: 22px;
          border: 1px solid #393328;
          border-radius: 7px;
          padding: 20px;
          background: #10100e;
          color: #f5f1e8;
        }

        .audit-heading {
          font-family: Georgia, serif;
          font-size: 23px;
          font-weight: 400;
          margin: 0 0 7px;
        }

        .audit-muted {
          color: #a49c8d;
          font-size: 12px;
          line-height: 1.7;
        }

        .audit-form {
          display: flex;
          gap: 10px;
          margin: 18px 0;
          flex-wrap: wrap;
        }

        .audit-input {
          flex: 1;
          min-width: 200px;
          background: #080808;
          border: 1px solid #39362d;
          border-radius: 4px;
          color: white;
          padding: 12px;
        }

        .audit-button {
          border: 1px solid #b99a55;
          background: #c3a365;
          color: #111;
          padding: 11px 16px;
          border-radius: 4px;
          font-weight: 700;
          cursor: pointer;
        }

        .audit-button:disabled {
          opacity: 0.55;
          cursor: wait;
        }

        .audit-entry {
          padding: 15px 0;
          border-top: 1px solid #302d25;
          overflow-wrap: anywhere;
        }

        .audit-action {
          color: #e0c37d;
          text-transform: capitalize;
          font-weight: 700;
          font-size: 13px;
        }

        .audit-note {
          margin-top: 7px;
          font-size: 13px;
          line-height: 1.7;
          white-space: pre-wrap;
        }

        .audit-error {
          color: #ffaaa1;
          font-size: 13px;
          margin: 10px 0;
        }

        .audit-success {
          color: #8ee0b0;
          font-size: 13px;
          margin: 10px 0;
        }
      `}</style>

      <h2 className="audit-heading">Deal Audit Trail</h2>
      <p className="audit-muted">
        Internal activity records and admin notes for this order.
      </p>

      <form className="audit-form" onSubmit={addNote}>
        <input
          className="audit-input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Add an internal admin note..."
          maxLength={1000}
          required
        />

        <button
          className="audit-button"
          type="submit"
          disabled={saving || !note.trim()}
        >
          {saving ? "Saving..." : "Add Note"}
        </button>
      </form>

      {error && <div className="audit-error">{error}</div>}
      {message && <div className="audit-success">{message}</div>}

      <div style={{ marginBottom: 14 }}>
        <button
          className="audit-button"
          type="button"
          onClick={() => void loadLogs()}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh History"}
        </button>
      </div>

      {loading ? (
        <p className="audit-muted">Loading activity records...</p>
      ) : logs.length === 0 ? (
        <p className="audit-muted">
          No audit records yet. Add an internal note to create the first record.
        </p>
      ) : (
        logs.map((log) => (
          <article className="audit-entry" key={log.id}>
            <div className="audit-action">
              {log.action.replaceAll("_", " ")}
            </div>

            <div className="audit-muted">
              {new Date(log.created_at).toLocaleString()}
            </div>

            <div className="audit-muted">
              Admin ID: {log.actor_id || "Not available"}
            </div>

            {log.note && (
              <div className="audit-note">{log.note}</div>
            )}

            {log.old_status && (
              <div className="audit-muted">
                Previous status: {log.old_status}
              </div>
            )}

            {log.new_status && (
              <div className="audit-muted">
                New status: {log.new_status}
              </div>
            )}
          </article>
        ))
      )}

      <p className="audit-muted">
        Notes are internal records, not customer messages or proof of payment.
      </p>
    </section>
  );
}
