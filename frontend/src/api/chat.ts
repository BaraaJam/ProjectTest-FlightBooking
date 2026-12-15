import { request } from "./client";
import type { ChatRequest, ChatResponse } from "./types";

export function sendChatMessage(body: ChatRequest) {
    return request<ChatResponse>("/api/chat", {
        method: "POST",
        body: JSON.stringify(body),
    });
}
