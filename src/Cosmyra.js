import React, { useState, useRef, useEffect } from "react";
import { supabase } from "./supabase";

const GREETING = "I have been waiting for your question. Your calculated chart is ready. What would you like to explore?";

export default function Cosmyra({ chartData = null }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: GREETING }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior:"smooth",block:"nearest" });
  }, [messages]);

  const verified = chartData?.verifiedChart;
  const description = verified
    ? verified.astrology.sunSign + " Sun · " +
      verified.astrology.risingSign + " Rising · " +
      verified.humanDesign.type + " · " +
      verified.humanDesign.authority + " Authority"
    : "A verified chart is needed for personalized answers.";

  async function askCosmyra() {
    const question = input.trim();
    if (!question || loading) return;
    if (!verified || !chartData) {
      setMessages(prev => [...prev, {
        role:"assistant",
        content:"An exact birth time and a verified chart are required for personalized guidance."
      }]);
      return;
    }
    if (question.length > 1800) {
      setMessages(prev => [...prev, {
        role:"assistant",
        content:"Please shorten your question to 1,800 characters."
      }]);
      return;
    }
    const current = [...messages, {role:"user",content:question}];
    setMessages(current);
    setInput("");
    setLoading(true);
    try {
      if (!supabase) throw new Error("Member accounts are unavailable in this testing preview.");
      const {data,error:sessionError} = await supabase.auth.getSession();
      if (sessionError || !data?.session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }
      // Never send a browser-written system prompt or computed chart to AI.
      // The server validates the birth location, recalculates both charts and
      // builds Cosmyra's instructions from its own results.
      const requestMessages = current.slice(1).slice(-12);
      while (requestMessages.length && requestMessages[0].role === "assistant") {
        requestMessages.shift();
      }
      const response = await fetch("/api/cosmyra", {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          Authorization:"Bearer " + data.session.access_token
        },
        body:JSON.stringify({
          birth: {
            birth_date:chartData.birth_date,
            birth_time:chartData.birth_time,
            birth_city:chartData.birth_city,
            birth_state:chartData.birth_state,
            birth_country:chartData.birth_country
          },
          messages:requestMessages
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Cosmyra is unavailable right now.");
      }
      const reply = result.content?.find(part => typeof part.text === "string")?.text;
      if (!reply) throw new Error("Cosmyra returned an empty answer.");
      setMessages(prev => [...prev,{role:"assistant",content:reply}]);
    } catch(err) {
      setMessages(prev => [...prev,{
        role:"assistant",
        content:err.message || "The stars are quiet for a moment. Please try again."
      }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cosmyra-chat">
      <div className="chat-header">
        <img src="/oracle1.png" alt="Cosmyra" className="chat-avatar" />
        <div>
          <div className="chat-name">Cosmyra</div>
          <div className="chat-status">✦ Ask YOUR Stars</div>
          <div className="chat-status">{description}</div>
        </div>
      </div>
      <div className="chat-messages">
        {messages.map((msg,i) => (
          <div key={i} className={"chat-bubble " +
              (msg.role === "user" ? "user-bubble" : "cosmyra-bubble")}>
            {msg.role === "assistant" && (
              <img src="/oracle1.png" alt="Cosmyra" className="bubble-avatar" />
            )}
            <div className="bubble-text">{msg.content}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-bubble cosmyra-bubble">
            <img src="/oracle1.png" alt="Cosmyra" className="bubble-avatar" />
            <div className="bubble-text typing"><span></span><span></span><span></span></div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <input className="chat-input" value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && askCosmyra()}
          placeholder="What would you like to ask YOUR stars today?"
          maxLength={1800}
          disabled={loading || !verified}
        />
        <button className="chat-send" onClick={askCosmyra}
          disabled={loading || !verified}>✦</button>
      </div>
    </div>
  );
}
