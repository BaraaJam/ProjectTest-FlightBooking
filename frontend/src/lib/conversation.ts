const STORAGE_KEY = "chat-session";

export function getConversationId(): string {
    let id = localStorate.getItem(STORAGE_KEY);
    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
}