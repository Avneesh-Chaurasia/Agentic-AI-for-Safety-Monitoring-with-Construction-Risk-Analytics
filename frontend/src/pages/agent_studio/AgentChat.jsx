import { useState, useRef, useEffect } from "react";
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
.agent-chat-page {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  flex: 1 1 0;

  display: flex;
  flex-direction: column;

  align-self: stretch;
  margin: 0 !important;
  padding: 0;

  overflow: hidden;
  position: relative;

  background: #0b1120;
  color: #e5e7eb;
  font-family: inherit;
}

.agent-chat-page * {
  box-sizing: border-box;
}

/* Scrollable conversation area */

.agent-chat-content {
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow-y: auto;
  padding: 30px 22px;
  scrollbar-width: thin;
  scrollbar-color: #35445a transparent;
}

.agent-chat-inner {
  width: 100%;
  max-width: 790px;
  min-height: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

/* Welcome screen - centered */

.agent-chat-welcome {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 20px;
}

.agent-chat-welcome h1 {
  margin: 0;
  color: #f1f3f6;
  font-size: 27px;
  font-weight: 600;
  letter-spacing: -0.6px;
}

/* Messages */

.agent-chat-messages {
  width: 100%;
  padding: 10px 0 20px;
}

.agent-chat-message {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 27px;
}

.agent-chat-message.user {
  justify-content: flex-end;
}

.agent-chat-avatar {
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

.agent-chat-avatar.assistant {
  background: #173b68;
  color: #9acbff;
}

.agent-chat-bubble {
  max-width: 80%;
  padding: 12px 16px;
  border: 1px solid #29384d;
  border-radius: 15px;
  background: #172337;
}

.agent-chat-message.user .agent-chat-bubble {
  border-color: #28578b;
  background: #1d4775;
}

.agent-chat-bubble p {
  margin: 0;
  color: #e2e8f0;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.agent-chat-message.user .agent-chat-bubble p {
  color: #f4f8ff;
}

/* Typing indicator */

.agent-chat-typing {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 7px 2px;
}

.agent-chat-typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #91bce9;
  animation: agentTyping 1s infinite ease-in-out;
}

.agent-chat-typing span:nth-child(2) {
  animation-delay: .15s;
}

.agent-chat-typing span:nth-child(3) {
  animation-delay: .3s;
}

@keyframes agentTyping {
  0%, 60%, 100% {
    opacity: .3;
    transform: translateY(0);
  }
  30% {
    opacity: 1;
    transform: translateY(-4px);
  }
}

/* Fixed bottom prompt */

.agent-chat-bottom {
  width: 100%;
  flex-shrink: 0;
  padding: 15px 22px 20px;
  background: #0b1120;
  position: relative;
  z-index: 2;
}

.agent-chat-composer-wrap {
  width: 100%;
  max-width: 790px;
  margin: 0 auto;
}

.agent-chat-composer {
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

.agent-chat-composer:focus-within {
  border-color: #607d9f;
  background: #1a2940;
}

.agent-chat-plus {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #b7c5d6;
}

.agent-chat-composer textarea {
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

.agent-chat-composer textarea::placeholder {
  color: #9aa8ba;
}

.agent-chat-send {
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

.agent-chat-send:hover:not(:disabled) {
  background: #438ce6;
}

.agent-chat-send:disabled {
  background: #45556b;
  color: #9ba9ba;
  cursor: not-allowed;
}

.agent-chat-disclaimer {
  margin: 11px 0 0;
  color: #77869a;
  font-size: 10px;
  text-align: center;
}

/* Responsive */

@media (max-width: 600px) {
  .agent-chat-content {
    padding: 20px 12px;
  }

  .agent-chat-welcome h1 {
    font-size: 22px;
  }

  .agent-chat-bottom {
    padding: 12px 12px 16px;
  }

  .agent-chat-composer {
    min-height: 53px;
    gap: 8px;
    padding-left: 12px;
  }

  .agent-chat-composer textarea {
    font-size: 13px;
  }

  .agent-chat-bubble {
    max-width: 88%;
  }
}

.agent-chat-welcome-content {
  width: 100%;
  max-width: 680px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 30px;
}

.agent-chat-prompts {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.agent-chat-prompt-card {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 17px;
  min-height: 100px;
  text-align: left;
  border: 1px solid #29384d;
  border-radius: 13px;
  background: #121e30;
  cursor: pointer;
  transition: all .2s ease;
}

.agent-chat-prompt-card:hover {
  background: #1a2b42;
  border-color: #4776a9;
  transform: translateY(-2px);
}

.agent-chat-prompt-icon {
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

.agent-chat-prompt-text h3 {
  margin: 2px 0 6px;
  color: #e8eef7;
  font-size: 13px;
  font-weight: 600;
}

.agent-chat-prompt-text p {
  margin: 0;
  color: #91a1b6;
  font-size: 11px;
  line-height: 1.6;
}

@media (max-width: 600px) {
  .agent-chat-welcome-content {
    gap: 23px;
  }

  .agent-chat-prompts {
    grid-template-columns: 1fr;
  }

  .agent-chat-prompt-card {
    min-height: 80px;
  }
}
/* =========================================
   AGENT STUDIO CHAT - FULL AVAILABLE SPACE
========================================= */

/* Remove spacing from the immediate layout wrapper. */
*:has(> .agent-chat-page) {
  display: flex !important;
  flex-direction: column;

  flex: 1 1 0 !important;

  width: 100% !important;
  height: 100% !important;

  min-width: 0 !important;
  min-height: 0 !important;

  margin: 0 !important;
  padding: 0 !important;

  overflow: hidden !important;
}

/* Make the chat occupy the complete available area. */
.agent-chat-page {
  width: 100% !important;
  height: 100% !important;

  min-width: 0 !important;
  min-height: 0 !important;

  flex: 1 1 0 !important;

  margin: 0 !important;
  padding: 0;

  overflow: hidden;
}

/* Conversation takes all remaining vertical space. */
.agent-chat-content {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;

  width: 100%;

  overflow-y: auto;
  overflow-x: hidden;
}

/* Keep the message input at the bottom. */
.agent-chat-bottom {
  flex: 0 0 auto;
  width: 100%;
  margin: 0;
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

export default function AgentChat() {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  // const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState(null);

  const messagesEndRef = useRef(null);
  const chatContentRef = useRef(null);
  const inputRef = useRef(null);
  const requestLockRef = useRef(false);

  // Same backend configuration as AIChat.jsx
  const API_BASE_URL = (
    import.meta.env.VITE_AUTH_API_BASE_URL ||
    "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  // Authenticated API request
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

  // Automatically scroll to the latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, isTyping]);

  // Send message to the actual backend
  const sendMessage = async (text = message) => {
    const prompt = text.trim();

    if (!prompt || isTyping || requestLockRef.current) return;

    if (prompt.length > 12000) {
      setError(
        "Message is too long. Please keep it under 12,000 characters."
      );
      return;
    }

    requestLockRef.current = true;
    setIsTyping(true);
    // setError("");

    // Display the user prompt immediately
    const temporaryId = `temp-${Date.now()}`;

    setMessages((previous) => [
      ...previous,
      {
        id: temporaryId,
        role: "user",
        content: prompt,
      },
    ]);

    setMessage("");

    try {
      let activeId = conversationId;

      // Create a conversation if this is the first message
      if (!activeId) {
        const conversation = await chatApiRequest(
          "/conversations",
          {
            method: "POST",
            body: JSON.stringify({
              title: prompt.slice(0, 60),
              project_id: null,
            }),
          }
        );

        activeId = conversation.id;
        setConversationId(activeId);
      }

      // Send the message to Gemini through FastAPI
      const result = await chatApiRequest(
        `/conversations/${activeId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            content: prompt,
          }),
        }
      );

      // Replace temporary message with saved messages
      // and display the actual AI response.
      setMessages((previous) => [
        ...previous.filter(
          (item) => item.id !== temporaryId
        ),
        {
          id: result.user_message.id,
          role: "user",
          content: result.user_message.content,
        },
        {
          id: result.assistant_message.id,
          role: "assistant",
          content: result.assistant_message.content,
        },
      ]);
    } catch (err) {
      console.error("Agent Chat Error:", err);

      // Display the failure as an AI response.
      setMessages((previous) => [
        ...previous,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content:
            "Gemini could not generate a response. Please try again.",
        },
      ]);
    }finally {
      requestLockRef.current = false;
      setIsTyping(false);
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

      <div className="agent-chat-page">

        {/* Scrollable chat history */}
        <main
          className="agent-chat-content"
          ref={chatContentRef}
        >
          <div className="agent-chat-inner">

            {messages.length === 0 ? (
              <div className="agent-chat-welcome">

                <div className="agent-chat-welcome-content">

                  <h1>Where should we begin?</h1>

                  <div className="agent-chat-prompts">

                    {suggestedPrompts.map((item, index) => {
                      const Icon = item.icon;

                      return (
                        <button
                          key={index}
                          type="button"
                          className="agent-chat-prompt-card"
                          onClick={() =>
                            handlePromptClick(item.prompt)
                          }
                          disabled={isTyping}
                        >
                          <div className="agent-chat-prompt-icon">
                            <Icon size={19} />
                          </div>

                          <div className="agent-chat-prompt-text">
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

              <div className="agent-chat-messages">

                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={`agent-chat-message ${
                      item.role === "user" ? "user" : ""
                    }`}
                  >

                    {item.role === "assistant" && (
                      <div className="agent-chat-avatar assistant">
                        <Bot size={18} />
                      </div>
                    )}

                    <div className="agent-chat-bubble">
                      <p>
                        {item.role === "assistant"
                          ? formatAssistantMessage(item.content)
                          : item.content}
                      </p>
                    </div>

                    {item.role === "user" && (
                      <div className="agent-chat-avatar">
                        <User size={17} />
                      </div>
                    )}

                  </div>
                ))}

                {/* AI typing indicator */}
                {isTyping && (
                  <div className="agent-chat-message">

                    <div className="agent-chat-avatar assistant">
                      <Bot size={18} />
                    </div>

                    <div className="agent-chat-bubble">
                      <div className="agent-chat-typing">
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>

                  </div>
                )}

                <div ref={messagesEndRef} />

              </div>
            )}

          </div>
        </main>

        {/* Bottom prompt area */}
        <footer className="agent-chat-bottom">

          <div className="agent-chat-composer-wrap">

            <form
              className="agent-chat-composer"
              onSubmit={handleSubmit}
            >

              <div className="agent-chat-plus">
                <Plus size={21} />
              </div>

              <textarea
                ref={inputRef}
                value={message}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
                onKeyDown={handleKeyDown}
                placeholder="Ask ConstructSafe AI"
                rows={1}
                aria-label="Ask ConstructSafe AI"
              />

              <button
                type="submit"
                className="agent-chat-send"
                disabled={!message.trim() || isTyping}
                title="Send prompt"
              >
                <Send size={16} />
              </button>

            </form>

            <p className="agent-chat-disclaimer">
              AI-generated responses should be verified before
              being used for site safety decisions.
            </p>

          </div>
        </footer>

        {/* API error notification */}
        {/* {error && (
          <div
            style={{
              margin: "0 22px 10px",
              padding: "10px 14px",
              border: "1px solid #854747",
              borderRadius: "9px",
              background: "#351e27",
              color: "#ffb5b5",
              fontSize: "12px",
            }}
            role="alert"
          >
            {error}

            <button
              type="button"
              onClick={() => setError("")}
              style={{
                float: "right",
                background: "transparent",
                border: "none",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              Dismiss
            </button>
          </div>
        )} */}

      </div>
    </>
  );
}

