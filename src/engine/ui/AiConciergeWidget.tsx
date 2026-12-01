'use client';

import { MessageSquare, Send, X } from 'lucide-react';
import { useState } from 'react';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export function AiConciergeWidget({
  storeId,
  storeName,
  accentColor,
  backendUrl = '',
}: {
  storeId: string;
  storeName: string;
  accentColor: string;
  backendUrl?: string;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: `Hi! Welcome to ${storeName}. Ask me about any product, price, or delivery.`,
    },
  ]);

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || busy) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);

    if (!backendUrl) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Our AI concierge is in preview mode here. On your live store, it answers using your real-time catalog!',
        },
      ]);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`${backendUrl}/api/v1/ai-agent/storefront/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': storeId,
        },
        body: JSON.stringify({
          message: trimmed,
          sessionId,
        }),
      });
      if (!res.ok) throw new Error('Chat unavailable');
      const data = (await res.json()) as { reply?: string; sessionId?: string };
      if (data.sessionId) setSessionId(data.sessionId);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply || 'Let me check that for you!',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Sorry, I could not reach the store assistant right now. Please try again shortly.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 60 }}>
      {open && (
        <div
          style={{
            width: 320,
            maxWidth: 'calc(100vw - 32px)',
            marginBottom: 12,
            borderRadius: 16,
            border: '1px solid rgba(0,0,0,0.12)',
            background: '#ffffff',
            color: '#111827',
            boxShadow: '0 20px 45px rgba(0,0,0,0.18)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              background: accentColor,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{storeName} AI Assistant</div>
              <div style={{ fontSize: 11, opacity: 0.85 }}>Instant catalog & order help</div>
            </div>
            <button
              type="button"
              aria-label="Close AI assistant"
              onClick={() => setOpen(false)}
              style={{ color: '#ffffff', background: 'transparent', border: 0, cursor: 'pointer' }}
            >
              <X size={18} />
            </button>
          </div>
          <div
            style={{
              padding: 12,
              maxHeight: 240,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              background: '#f8fafc',
              fontSize: 13,
            }}
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  padding: '8px 11px',
                  borderRadius: 12,
                  background: m.role === 'user' ? accentColor : '#ffffff',
                  color: m.role === 'user' ? '#ffffff' : '#111827',
                  border: m.role === 'user' ? 'none' : '1px solid #e5e7eb',
                }}
              >
                {m.text}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            style={{
              display: 'flex',
              gap: 6,
              padding: 8,
              borderTop: '1px solid #e5e7eb',
              background: '#ffffff',
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about stock or delivery..."
              style={{
                flex: 1,
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid #d1d5db',
                fontSize: 13,
              }}
            />
            <button
              type="submit"
              disabled={busy}
              aria-label="Send message"
              style={{
                padding: '0 12px',
                borderRadius: 10,
                border: 0,
                background: accentColor,
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          height: 46,
          padding: '0 18px',
          borderRadius: 999,
          border: 0,
          background: accentColor,
          color: '#ffffff',
          fontSize: 13,
          fontWeight: 700,
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          cursor: 'pointer',
        }}
      >
        <MessageSquare size={17} />
        <span>Ask AI Shop Assistant</span>
      </button>
    </div>
  );
}
