const EVENT = "flights:changed";

// Tell the whole app that flight data changed
export function notifyFlightsChanged() {
    window.dispatchEvent(new Event(EVENT));
}

export function onFlightsChanged(handler: () => void) {
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
}
