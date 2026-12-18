import remarkGfm from "remark-gfm";
import Markdown from "react-markdown";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { streamChatMessage } from "../api/chat";
import type { ChatMessage, Flight } from "../api/types";
import { findFlightNumbers } from "../lib/flightNumbers";
import { getAllFlights } from "../api/flights";
import ChatFlightCard from "./ChatFlightCard";
import { getConversationId } from "../lib/conversation";
import { notifyFlightsChanged } from "../lib/flightEvents";

// True when the AI asks for confirmation ("Reply confirm to continue.")
function asksForConfirmation(text: string): boolean {
    return /reply\W+confirm/i.test(text);
}


// Builds one chat bubble object
function createMessage(sender: ChatMessage["sender"], text: string): ChatMessage {
    return { id: crypto.randomUUID(), sender, text, createdAt: new Date().toISOString() };
}

const SUGGESTED_PROMPTS = [
    "Show available flights",
    "Show my bookings",
    "Cancel my booking",
];

type ChatWidgetProps = {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
};

export default function ChatWidget({ isOpen, onOpenChange }: ChatWidgetProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    // Scroll to the newest message
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isSending]);

    // Send one message. Used by the form AND the buttons.
    const sendMessage = async (text : string) => {
        if (!text || isSending) return;

        setMessages((prev) => [...prev, createMessage("user", text)]);
        setInput("");
        setError(null);
        setIsSending(true);

        const replyId = crypto.randomUUID();
        setMessages((prev) => [
            ...prev,
            { id: replyId, sender: "assistant", text: "", createdAt: new Date().toISOString() },
        ]);

        try {
            const reply = await streamChatMessage(
                { conversationId: getConversationId(), message: text },
                (chunk) =>
                    setMessages((prev) =>
                        prev.map((m) => (m.id === replyId ? { ...m, text: m.text + chunk } : m))
                    )
            );

            let allFlights: Flight[] = [];
            try {
                allFlights = await getAllFlights();
            } catch {
                // The cards are extra. If this fails, the text reply still shows.
            }

            const byNumber = new Map(allFlights.map((f) => [f.flightNumber, f]));
            const flights = findFlightNumbers(reply)
                .map((n) => byNumber.get(n))
                .filter((f): f is Flight => f !== undefined);

            setMessages((prev) =>
                prev.map((m) => {
                    if (m.id === replyId) return { ...m, text: reply, flights };
                    return m.flights
                        ? { ...m, flights: m.flights.map((f) => byNumber.get(f.flightNumber) ?? f) }
                        : m;
                })
            );

            notifyFlightsChanged();
        } catch (err) {
            setMessages((prev) => prev.filter((m) => !(m.id === replyId && m.text === "")));
            setError(
                err instanceof TypeError
                    ? "SkyAssist can't be reached right now. Please try again later."
                    : err instanceof Error
                        ? err.message
                        : "Something went wrong."
            );
        } finally {
            setIsSending(false);
        }

    };

    // The form only stops the reload, then passes the typed text on.
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        sendMessage(input.trim());
    };

    const lastMessageId = messages[messages.length - 1]?.id;

    return (
        <>
            <button
                type="button"
                onClick={() => onOpenChange(true)}
                aria-label="Open SkyAssist chat"
                aria-hidden={isOpen}
                tabIndex={isOpen ? -1 : 0}
                className={`fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-md bg-slate-900 text-white shadow-lg transition-all duration-200 ease-out hover:bg-slate-800 motion-reduce:transition-none ${
                    isOpen ? "pointer-events-none scale-75 opacity-0" : "scale-100 opacity-100"
                }`}
            >
                <MessageCircle className="h-6 w-6" />
            </button>

            <section
                aria-label="SkyAssist chat"
                aria-hidden={!isOpen}
                inert={!isOpen}
                className={`fixed inset-x-0 bottom-0 top-20 z-40 flex origin-bottom flex-col overflow-hidden bg-white transition-all duration-200 ease-out sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100dvh-3rem)] sm:w-96 sm:origin-bottom-right sm:rounded-md  sm:shadow-2xl motion-reduce:transition-none ${
                    isOpen
                        ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
                        : "pointer-events-none invisible translate-y-3 scale-95 opacity-0"
                }`}
            >
                <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
                    <div>
                        <h2 className="font-semibold leading-tight">SkyAssist</h2>
                        <p className="text-xs text-slate-500">AI flight assistant</p>
                    </div>
                    <button type="button" onClick={() => onOpenChange(false)} aria-label="Close SkyAssist chat" className="rounded p-1 hover:bg-slate-100">
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                    {messages.length === 0 && (
                        <div className="space-y-3">
                            <p className="text-sm text-slate-500">Hi, I'm SkyAssist. Ask me about flights, bookings or cancellations.</p>
                            <div className="flex flex-wrap gap-2">
                                {SUGGESTED_PROMPTS.map((prompt) => (
                                    <button
                                        key={prompt}
                                        type="button"
                                        onClick={() => sendMessage(prompt)}
                                        disabled={isSending}
                                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-50"
                                    >
                                        {prompt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((m) => {
                        if (m.sender === "assistant" && m.text === "") return null;
                        const isConfirm = m.sender === "assistant" && asksForConfirmation(m.text);
                        const showConfirmButtons = isConfirm && m.id === lastMessageId && !isSending;

                        return (
                            <div key={m.id} className="space-y-2">
                                <div key={m.id} className={m.sender === "user" ? "flex justify-end" : "flex justify-start"}>
                                    <div className={`max-w-[80%] rounded-md px-3 py-2 text-sm [&_table]:block [&_table]:overflow-x-auto [&_th]:px-2 [&_td]:px-2 [&_th]:text-left ${
                                        m.sender === "user"
                                            ? "whitespace-pre-wrap bg-slate-900 text-white"
                                            : "bg-slate-100 text-slate-900 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                                    }`}>
                                        {m.sender === "assistant" ? <Markdown remarkPlugins={[remarkGfm]}>{m.text}</Markdown> : m.text}
                                    </div>
                                </div>

                                {!isConfirm && m.flights && m.flights.length > 0 && (
                                    <ul className="space-y-2">
                                        {m.flights && m.flights.length > 0 && (
                                            <ul className="space-y-2">
                                                {m.flights.map((f) => (
                                                    <ChatFlightCard
                                                        key={f.id}
                                                        flight={f}
                                                        disabled={isSending}
                                                        onBook={(n) => sendMessage(`Book ${n}`)}
                                                    />
                                                ))}
                                            </ul>
                                        )}
                                    </ul>
                                )}

                                {showConfirmButtons && (
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => sendMessage("confirm")}
                                                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-800">
                                            Confirm
                                        </button>
                                        <button type="button" onClick={() => sendMessage("no")}
                                                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100">
                                            No
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}


                    {messages.map((m) => (
                        <div key={m.id} className="space-y-2">



                        </div>
                    ))}


                    {isSending && messages[messages.length - 1]?.text === "" && (
                        <p className="text-sm text-slate-500">SkyAssist is answering…</p>
                    )}
                    {error && <p role="alert" className="max-w-[80%] min-h-0 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
                    <div ref={bottomRef}/>


                </div>

                <form onSubmit={handleSubmit} className="shrink-0 flex gap-2 border-t border-slate-300 p-3">
                    <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask SkyAssist…"
                        aria-label="Message SkyAssist"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm selection:bg-slate-900 selection:text-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                    />
                    <button type="submit" disabled={isSending || !input.trim()} aria-label="Send message to SkyAssist" className="rounded-lg bg-slate-900 px-3 text-white disabled:opacity-50">
                        <Send className="h-4 w-4" />
                    </button>
                </form>
            </section>
        </>
    );
}