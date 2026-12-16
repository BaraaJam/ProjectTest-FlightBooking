const STORAGE_KEY = "chat-session";

export function getConversationId(): string {
    let id = sessionStorage.getItem(STORAGE_KEY);
    if (!id) {
        id = crypto.randomUUID();
        sessionStorage.setItem(STORAGE_KEY, id);
    }
    return id;
}