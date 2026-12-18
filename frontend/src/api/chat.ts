import { request } from "./client";
import type { ChatRequest, ChatResponse, ProblemDetail } from "./types";
import { BASE_URL } from "./client";

export function sendChatMessage(body: ChatRequest) {
    return request<ChatResponse>("/api/chat", {
        method: "POST",
        body: JSON.stringify(body),
    });
}

// Sends a message and reads the reply piece by piece.
export async function streamChatMessage(
    body: ChatRequest,
    onChunk: (chunk: string) => void
): Promise<string> {
    const response = await fetch(`${BASE_URL}/api/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
});

    if (!response.ok || !response.body) {
        let message = `Request failed (${response.status})`;
        try {
            const problem: ProblemDetail = await response.json();
            if (problem.detail) message = problem.detail;
        } catch {
            // body is not JSON → keep the fallback
        }
        throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        fullText += chunk;
        onChunk(chunk);
    }

    return fullText;
}