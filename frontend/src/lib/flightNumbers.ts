const FLIGHT_NUMBER = /\bFL\d{3,}\b/g;

export function findFlightNumbers(text: string): string[] {
    return [...new Set(text.match(FLIGHT_NUMBER) ?? [])];
}
