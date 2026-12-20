import { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  Send,
  Plus,
  Bot,
  User,
  FolderKanban,
  ShieldCheck,
  ClipboardCheck,
  Workflow,
} from "lucide-react";

const suggestedPrompts = [
  {
    icon: FolderKanban,
    title: "My Projects",
    description: "Explore your projects and their activities.",
    prompt: "Give me an overview of my projects and their current status.",
  },
  {
    icon: ShieldCheck,
    title: "Safety & Risk Analysis",
    description: "Understand safety risks and findings.",
    prompt: "Explain the safety risks identified in my projects.",
  },
  {
    icon: ClipboardCheck,
    title: "Inspections & Compliance",
    description: "Review inspections and compliance records.",
    prompt: "Summarize my latest inspection findings.",
  },
  {
    icon: Workflow,
    title: "AI Agent Workflows",
    description: "Understand how ConstructSafe AI agents work.",
    prompt: "Explain the complete workflow of ConstructSafe AI agents.",
  },
];

const styles = `
/* =========================================
   AI CHAT - ISOLATED PAGE LAYOUT
========================================= */

/* Only modify the workspace content when AI Chat is mounted */
.workspace-content:has(> .ai-chat-page) {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: none;
}


/* =========================================
   FULL-WIDTH AI CHAT - REMOVE OUTER GAPS
========================================= */

.workspace-content:has(> .ai-chat-page) {
  padding: 0 !important;
  margin: 0 !important;
  gap: 0 !important;

  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;

  overflow: hidden;
  align-items: stretch;
}

.workspace-content:has(> .ai-chat-page) > .ai-chat-page {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  flex: 1 1 0;

  margin: 0 !important;
  border-radius: 0;
}

.ai-chat-page {
  position: relative;
  flex: 1 1 0;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;

  display: flex;
  flex-direction: column;

  overflow: hidden;
  background: #0b1120;
  color: #e5e7eb;
  font-family: inherit;
  isolation: isolate;
}

.ai-chat-page *,
.ai-chat-page *::before,
.ai-chat-page *::after {
  box-sizing: border-box;
}

/* =========================================
   SCROLLABLE CONVERSATION AREA
========================================= */

.ai-chat-content {
  flex: 1 1 0;
  width: 100%;
  min-width: 0;
  min-height: 0;

  overflow-x: hidden;
  overflow-y: auto;

  padding: 30px 22px;

  scrollbar-width: thin;
  scrollbar-color: #35445a transparent;

  overscroll-behavior-y: contain;
  scroll-behavior: smooth;
  -webkit-overflow-scrolling: touch;
}

.ai-chat-content::-webkit-scrollbar {
  width: 6px;
}

.ai-chat-content::-webkit-scrollbar-track {
  background: transparent;
}

.ai-chat-content::-webkit-scrollbar-thumb {
  background: #35445a;
  border-radius: 10px;
}

.ai-chat-content::-webkit-scrollbar-thumb:hover {
  background: #526783;
}

.ai-chat-inner {
  width: 100%;
  max-width: 790px;
  min-height: 100%;
  margin: 0 auto;

  display: flex;
  flex-direction: column;
}

/* =========================================
   WELCOME SCREEN
========================================= */

.ai-chat-welcome {
  flex: 1 0 auto;
  min-height: 100%;

  display: flex;
  align-items: center;
  justify-content: center;

  text-align: center;
  padding: 30px 20px;
}

.ai-chat-welcome-content {
  width: 100%;
  max-width: 680px;

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 30px;
}

.ai-chat-welcome h1 {
  margin: 0;
  color: #f1f3f6;
  font-size: 27px;
  font-weight: 600;
  letter-spacing: -0.6px;
}

/* =========================================
   SUGGESTED PROMPTS
========================================= */

.ai-chat-prompts {
  width: 100%;

  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.ai-chat-prompt-card {
  display: flex;
  align-items: flex-start;
  gap: 13px;

  padding: 17px;
  min-height: 100px;

  text-align: left;

  border: 1px solid #29384d;
  border-radius: 13px;

  background: #121e30;
  color: inherit;

  cursor: pointer;
  transition: all .2s ease;
}

.ai-chat-prompt-card:hover {
  background: #1a2b42;
  border-color: #4776a9;
  transform: translateY(-2px);
}

.ai-chat-prompt-icon {
  width: 37px;
  height: 37px;
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  border-radius: 10px;
  background: #1d3552;
  color: #8fc5ff;
}

.ai-chat-prompt-text h3 {
  margin: 2px 0 6px;
  color: #e8eef7;
  font-size: 13px;
  font-weight: 600;
}

.ai-chat-prompt-text p {
  margin: 0;
  color: #91a1b6;
  font-size: 11px;
  line-height: 1.6;
}

/* =========================================
   CONVERSATION MESSAGES
========================================= */

.ai-chat-messages {
  width: 100%;
  padding: 10px 0 24px;
}

.ai-chat-message {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 27px;
  width: 100%;
}

.ai-chat-message.user {
  justify-content: flex-end;
}

.ai-chat-avatar {
  width: 34px;
  height: 34px;
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  border-radius: 50%;
  background: #26364c;
  color: #d2deec;
}

.ai-chat-avatar.assistant {
  background: #173b68;
  color: #9acbff;
}

.ai-chat-bubble {
  max-width: 80%;
  min-width: 0;

  padding: 12px 16px;

  border: 1px solid #29384d;
  border-radius: 15px;

  background: #172337;
  overflow-wrap: anywhere;
}

.ai-chat-message.user .ai-chat-bubble {
  border-color: #28578b;
  background: #1d4775;
}

.ai-chat-bubble p {
  margin: 0;
  color: #e2e8f0;
  font-size: 13px;
  line-height: 1.8;

  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ai-chat-message.user .ai-chat-bubble p {
  color: #f4f8ff;
}

/* =========================================
   TYPING INDICATOR
========================================= */

.ai-chat-typing {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 7px 2px;
}

.ai-chat-typing span {
  width: 6px;
  height: 6px;

  border-radius: 50%;
  background: #91bce9;

  animation: aiChatTyping 1s infinite ease-in-out;
}

.ai-chat-typing span:nth-child(2) {
  animation-delay: .15s;
}

.ai-chat-typing span:nth-child(3) {
  animation-delay: .3s;
}

@keyframes aiChatTyping {
  0%, 60%, 100% {
    opacity: .3;
    transform: translateY(0);
  }

  30% {
    opacity: 1;
    transform: translateY(-4px);
  }
}

/* =========================================
   FIXED BOTTOM PROMPT AREA
========================================= */

.ai-chat-bottom {
  position: relative;
  z-index: 10;

  width: 100%;
  flex: 0 0 auto;
  min-width: 0;

  padding: 15px 22px 20px;

  background: #0b1120;
  border-top: 1px solid rgba(41, 56, 77, 0.15);
}

.ai-chat-composer-wrap {
  width: 100%;
  max-width: 790px;
  margin: 0 auto;
}

.ai-chat-composer {
  width: 100%;
  min-height: 58px;

  display: flex;
  align-items: center;
  gap: 12px;

  padding: 8px 10px 8px 16px;

  border: 1px solid #39485c;
  border-radius: 30px;

  background: #172337;

  box-shadow: 0 4px 18px rgba(0, 0, 0, .18);

  transition: border-color .2s, background .2s;
}

.ai-chat-composer:focus-within {
  border-color: #607d9f;
  background: #1a2940;
}

.ai-chat-plus {
  width: 30px;
  height: 30px;
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  color: #b7c5d6;
}

.ai-chat-composer textarea {
  flex: 1;
  min-width: 0;
  min-height: 34px;
  max-height: 130px;

  resize: none;

  padding: 8px 0;

  border: none;
  outline: none;

  background: transparent;
  color: #f1f5f9;

  font-family: inherit;
  font-size: 14px;
  line-height: 1.5;
}

.ai-chat-composer textarea::placeholder {
  color: #9aa8ba;
}

.ai-chat-send {
  width: 38px;
  height: 38px;
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  border: none;
  border-radius: 50%;

  background: #3478cf;
  color: #fff;

  cursor: pointer;
  transition: background .2s;
}

.ai-chat-send:hover:not(:disabled) {
  background: #438ce6;
}

.ai-chat-send:disabled {
  background: #45556b;
  color: #9ba9ba;
  cursor: not-allowed;
}

.ai-chat-disclaimer {
  margin: 11px 0 0;

  color: #77869a;
  font-size: 10px;
  text-align: center;
}

/* =========================================
   RESPONSIVE DESIGN
========================================= */

@media (max-width: 600px) {
  .ai-chat-content {
    padding: 20px 12px;
  }

  .ai-chat-welcome {
    padding: 20px 8px;
  }

  .ai-chat-welcome h1 {
    font-size: 22px;
  }

  .ai-chat-welcome-content {
    gap: 23px;
  }

  .ai-chat-prompts {
    grid-template-columns: 1fr;
  }

  .ai-chat-prompt-card {
    min-height: 80px;
  }

  .ai-chat-bottom {
    padding: 12px 12px 16px;
  }

  .ai-chat-composer {
    min-height: 53px;
    gap: 8px;
    padding-left: 12px;
  }

  .ai-chat-composer textarea {
    font-size: 13px;
  }

  .ai-chat-bubble {
    max-width: 88%;
  }
}

@media (max-height: 600px) {
  .ai-chat-bottom {
    padding-top: 8px;
    padding-bottom: 10px;
  }

  .ai-chat-disclaimer {
    margin-top: 6px;
  }
}
`;

function formatAssistantMessage(content = "") {
  let bulletIndex = 0;

  return content
    .split("\n")
    .map((line) => {
      // Remove Markdown heading markers.
      line = line.replace(/^\s*#{1,6}\s*/, "");

      // Remove bold and italic markers.
      line = line.replace(/\*\*(.*?)\*\*/g, "$1");
      line = line.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1");
      line = line.replace(/__(.*?)__/g, "$1");
      line = line.replace(/(?<!_)_([^_\n]+)_(?!_)/g, "$1");

      // Convert bullet points into alphabetical points.
      if (/^\s*[-*]\s+/.test(line)) {
        const letter = String.fromCharCode(97 + (bulletIndex % 26));
        bulletIndex++;

        return line.replace(/^(\s*)[-*]\s+/, `$1${letter}) `);
      }

      if (line.trim()) {
        bulletIndex = 0;
      }

      return line;
    })
    .join("\n");
}

export default function AIChat() {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const [conversationId, setConversationId] = useState(null);

  const chatContentRef = useRef(null);  
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const requestLockRef = useRef(false);

  const scrollConversationToBottom = () => {
    const container = chatContentRef.current;

    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  };

  useLayoutEffect(() => {
    scrollConversationToBottom();
  }, [messages, isTyping]);

  const API_BASE_URL = (
    import.meta.env.VITE_AUTH_API_BASE_URL ||
    "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  const chatApiRequest = async (endpoint, options = {}) => {
    const token = sessionStorage.getItem(
      "constructsafe_access_token"
    );

    if (!token) {
      throw new Error(
        "Authentication token not found. Please sign in again."
      );
    }

    let response;

    try {
      response = await fetch(
        `${API_BASE_URL}/api/chat${endpoint}`,
        {
          ...options,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            ...options.headers,
          },
        }
      );
    } catch {
      throw new Error(
        "Cannot connect to the backend. Please check whether FastAPI is running."
      );
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error("Session expired. Please sign in again.");
      }

      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : `Backend request failed (${response.status}).`
      );
    }

    return data;
  };
  
  const sendMessage = async (text = message) => {
    const prompt = text.trim();

    if (!prompt || isTyping || requestLockRef.current) return;

    if (prompt.length > 12000) {
      setError("Message is too long. Please keep it under 12,000 characters.");
      return;
    }

    requestLockRef.current = true;
    setIsTyping(true);

    const temporaryId = `temp-${Date.now()}`;
    const assistantTemporaryId = `assistant-stream-${Date.now()}`;

    let assistantPlaceholderAdded = false;

    setMessages((previous) => [
      ...previous,
      {
        id: temporaryId,
        role: "user",
        content: prompt,
      },
    ]);

    setMessage("");

    requestAnimationFrame(() => scrollConversationToBottom());

    try {
      let activeId = conversationId;

      // Create a conversation if one does not already exist.
      if (!activeId) {
        const conversation = await chatApiRequest("/conversations", {
          method: "POST",
          body: JSON.stringify({
            title: prompt.slice(0, 60),
            project_id: null,
          }),
        });

        activeId = conversation.id;
        setConversationId(activeId);
      }

      // Add an empty assistant bubble for progressive text.
      setMessages((previous) => [
        ...previous,
        {
          id: assistantTemporaryId,
          role: "assistant",
          content: "",
        },
      ]);

      assistantPlaceholderAdded = true;

      const token = sessionStorage.getItem(
        "constructsafe_access_token"
      );

      if (!token) {
        throw new Error("Authentication token not found. Please sign in again.");
      }

      // Call the streaming endpoint.
      const response = await fetch(
        `${API_BASE_URL}/api/chat/conversations/${activeId}/messages/stream`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify({
            content: prompt,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
          throw new Error("Session expired. Please sign in again.");
        }

        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : `Streaming request failed (${response.status}).`
        );
      }

      if (!response.body) {
        throw new Error("Your browser does not support response streaming.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let buffer = "";
      let completed = false;

      // Process one complete SSE event.
      const processEvent = (block) => {
        if (!block.trim()) return;

        let eventName = "message";
        const dataLines = [];

        block.split(/\r?\n/).forEach((line) => {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trimStart());
          }
        });

        if (!dataLines.length) return;

        const payload = JSON.parse(dataLines.join("\n"));

        if (eventName === "start") {
          // Replace temporary user ID with database ID.
          setMessages((previous) =>
            previous.map((item) =>
              item.id === temporaryId
                ? { ...item, id: payload.user_message_id }
                : item
            )
          );
        }

        else if (eventName === "chunk") {
          // Append every Gemini fragment to the same assistant bubble.
          setMessages((previous) =>
            previous.map((item) =>
              item.id === assistantTemporaryId
                ? {
                    ...item,
                    content: item.content + (payload.text || ""),
                  }
                : item
            )
          );

          requestAnimationFrame(() => scrollConversationToBottom());
        }

        else if (eventName === "complete") {
          // Replace temporary assistant ID with the saved database ID.
          setMessages((previous) =>
            previous.map((item) =>
              item.id === assistantTemporaryId
                ? {
                    ...item,
                    id: payload.assistant_message_id,
                    content: payload.content,
                  }
                : item
            )
          );

          completed = true;
        }

        else if (eventName === "error") {
          throw new Error(
            payload.message || "Gemini could not generate a response."
          );
        }
      };

      // Read the response progressively.
      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split(/\r?\n\r?\n/);

        buffer = events.pop() || "";

        for (const eventBlock of events) {
          processEvent(eventBlock);
        }
      }

      // Process any remaining buffered data.
      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      if (!completed) {
        throw new Error(
          "The connection ended before Gemini completed its response."
        );
      }

      requestAnimationFrame(() => scrollConversationToBottom());

    } catch (err) {
      console.error("AI Chat Streaming Error:", err);

      const errorMessage =
        err.message || "Gemini could not generate a response. Please try again.";

      setMessages((previous) => {
        const hasPlaceholder = previous.some(
          (item) => item.id === assistantTemporaryId
        );

        if (hasPlaceholder) {
          return previous.map((item) =>
            item.id === assistantTemporaryId
              ? {
                  ...item,
                  content: item.content
                    ? `${item.content}\n\n[Response interrupted: ${errorMessage}]`
                    : errorMessage,
                }
              : item
          );
        }

        return [
          ...previous,
          {
            id: `error-${Date.now()}`,
            role: "assistant",
            content: errorMessage,
          },
        ];
      });

      setError(errorMessage);

    } finally {
      requestLockRef.current = false;
      setIsTyping(false);

      requestAnimationFrame(() => scrollConversationToBottom());
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const handlePromptClick = (prompt) => {
    sendMessage(prompt);
  };

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      <style>{styles}</style>

      <div className="ai-chat-page">

        {/* Independent scrollable chat history */}
        <main
          className="ai-chat-content"
          ref={chatContentRef}
          aria-label="Conversation history"
        >
          <div className="ai-chat-inner">

            {messages.length === 0 ? (
              <div className="ai-chat-welcome">

                <div className="ai-chat-welcome-content">

                  <h1>Where should we begin?</h1>

                  <div className="ai-chat-prompts">

                    {suggestedPrompts.map((item, index) => {
                      const Icon = item.icon;

                      return (
                        <button
                          key={index}
                          type="button"
                          className="ai-chat-prompt-card"
                          onClick={() => handlePromptClick(item.prompt)}
                        >
                          <div className="ai-chat-prompt-icon">
                            <Icon size={19} />
                          </div>

                          <div className="ai-chat-prompt-text">
                            <h3>{item.title}</h3>
                            <p>{item.description}</p>
                          </div>
                        </button>
                      );
                    })}

                  </div>

                </div>

              </div>
            ) : (

              <div className="ai-chat-messages">

                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={`ai-chat-message ${
                      item.role === "user" ? "user" : ""
                    }`}
                  >

                    {item.role === "assistant" && (
                      <div className="ai-chat-avatar assistant">
                        <Bot size={18} />
                      </div>
                    )}
                    <div className="ai-chat-bubble">
                      {item.role === "assistant" &&
                      item.id.toString().startsWith("assistant-stream-") &&
                      !item.content ? (
                        <div className="ai-chat-typing">
                          <span />
                          <span />
                          <span />
                        </div>
                      ) : (
                        <p>
                          {item.role === "assistant"
                            ? formatAssistantMessage(item.content)
                            : item.content}
                        </p>
                      )}
                    </div>
                    {item.role === "user" && (
                      <div className="ai-chat-avatar">
                        <User size={17} />
                      </div>
                    )}

                  </div>
                ))}

                {/* {isTyping && (
                  <div className="ai-chat-message">

                    <div className="ai-chat-avatar assistant">
                      <Bot size={18} />
                    </div>

                    <div className="ai-chat-bubble">
                      <div className="ai-chat-typing">
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>

                  </div>
                )} */}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </main>

        {/* Persistent bottom composer - never scrolls */}
        <footer className="ai-chat-bottom">
          <div className="ai-chat-composer-wrap">
            <form
              className="ai-chat-composer"
              onSubmit={handleSubmit}
            >
              <div className="ai-chat-plus">
                <Plus size={21} />
              </div>
              <textarea
                ref={inputRef}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask ConstructSafe AI"
                rows={1}
                aria-label="Ask ConstructSafe AI"
              />
              <button
                type="submit"
                className="ai-chat-send"
                disabled={!message.trim() || isTyping}
                title="Send prompt"
                aria-label="Send message"
              >
                <Send size={16} />
              </button>
            </form>
            <p className="ai-chat-disclaimer">
              AI-generated responses should be verified before being used
              for site safety decisions.
            </p>
          </div>
        </footer>
      </div>
    </>
  );
}
