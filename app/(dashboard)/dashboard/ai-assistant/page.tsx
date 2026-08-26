"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, ShieldAlert, Loader, Trash2 } from 'lucide-react';

/*
  FILE PURPOSE:
  AI Chat Assistant Page (/dashboard/ai-assistant).

  WHY IT EXISTS:
  Provides an interactive interface to query general wellness questions,
  with immediate flashing triage overlays if emergencies are detected.

  NEXT.JS ROLE:
  This is a Client Component.

  DATA FLOW:
  User input -> POST /api/ai-assistant -> Display AI response or Emergency card.
*/

interface Message {
  role: 'user' | 'assistant';
  content: string;
  emergency?: boolean;
}

export default function AIAssistantPage() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I am your HealthSync wellness companion. Ask me any general health questions, medication storage tips, or macro balance queries. \n\n*Note: I cannot diagnose medical emergencies. If you are experiencing severe symptoms, please visit a clinic immediately.*'
    }
  ]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of conversation
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content
          }))
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to generate response');
      }

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.content,
        emergency: data.emergency
      }]);
    } catch (err: any) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Sorry, I encountered an error: ${err.message}. Please verify your network and try again.`
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: 'Conversation history cleared. Ask me any general wellness or dietary question!'
      }
    ]);
  };

  return (
    <div className="space-y-8 flex flex-col h-[calc(100vh-140px)]">
      {/* Header */}
      <div className="flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">AI Assistant</h1>
          <p className="text-slate-500 mt-1">Get clinical wellness insights and diet tips from your health companion.</p>
        </div>
        <button
          onClick={handleClearChat}
          className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold p-2.5 rounded-xl border-none cursor-pointer text-xs flex items-center gap-1.5"
          aria-label="Clear chat history"
        >
          <Trash2 className="w-4 h-4" />
          <span>Clear Chat</span>
        </button>
      </div>

      {/* Chat Display Box */}
      <div className="flex-1 min-h-0 bg-white border border-slate-200/80 rounded-2xl flex flex-col overflow-hidden shadow-sm">
        
        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            
            if (msg.emergency) {
              return (
                <div key={index} className="flex gap-4 items-start max-w-2xl bg-red-50 border border-red-200 text-red-700 p-5 rounded-2xl animate-pulse">
                  <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />
                  <div className="text-sm leading-relaxed whitespace-pre-line font-medium">
                    {msg.content}
                  </div>
                </div>
              );
            }

            return (
              <div 
                key={index} 
                className={`flex gap-4 items-start ${isUser ? 'justify-end' : ''}`}
              >
                {/* Avatar */}
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-blue-600" />
                  </div>
                )}

                {/* Message Bubble */}
                <div className={`p-4 rounded-2xl text-xs max-w-xl leading-relaxed whitespace-pre-line ${
                  isUser 
                    ? 'bg-blue-600 text-white font-medium rounded-tr-none' 
                    : 'bg-slate-50 border border-slate-100 text-slate-700 rounded-tl-none'
                }`}>
                  {msg.content}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-slate-600" />
                  </div>
                )}
              </div>
            );
          })}
          
          {loading && (
            <div className="flex gap-4 items-center text-slate-400 text-xs">
              <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-blue-600" />
              </div>
              <span className="flex items-center gap-1.5 font-semibold">
                <Loader className="w-4 h-4 animate-spin text-blue-600" />
                Thinking...
              </span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar Form */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-100 flex gap-2 shrink-0 bg-slate-50">
          <input
            type="text"
            placeholder="Describe your query or symptom (e.g. Can I take Dolo with food?)..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold p-2.5 rounded-xl border-none cursor-pointer disabled:opacity-50 flex items-center justify-center shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

      </div>
    </div>
  );
}
