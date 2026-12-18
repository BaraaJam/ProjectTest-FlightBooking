import { Clock, MapPin, Tag } from "lucide-react";
import type { Flight } from "../api/types";
import { formatDateTime, formatPrice, formatTime } from "../lib/format";

type ChatFlightCardProps = {
    flight: Flight;
    disabled: boolean;
    onBook: (flightNumber: string) => void;
};

export default function ChatFlightCard({ flight, disabled, onBook }: ChatFlightCardProps) {
    const isAvailable = flight.status === "AVAILABLE";

    return (
        <li className="rounded-md border border-slate-200 bg-white p-3 text-sm">
            <div className="flex items-center justify-between">
                <span className="font-semibold">{flight.flightNumber}</span>
                <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    isAvailable ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
                }`}>
                    {isAvailable ? "Available" : "Booked"}
                </span>
            </div>

            <p className="mt-1 flex items-center gap-1.5 font-medium">
                <MapPin size={13} className="text-slate-400" aria-hidden />
                {flight.destination}
            </p>
            <p className="mt-1 flex items-center gap-1.5 tabular-nums text-slate-600">
                <Clock size={13} className="text-slate-400" aria-hidden />
                {formatDateTime(flight.departureTime)} → {formatTime(flight.arrivalTime)}
            </p>

            <div className="mt-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold tabular-nums">
                    <Tag size={13} className="text-slate-400" aria-hidden />
                    {formatPrice(flight.price)}
                </span>
                {isAvailable && (
                    <button
                        type="button"
                        onClick={() => onBook(flight.flightNumber)}
                        disabled={disabled}
                        className="rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                        Book
                    </button>
                )}
            </div>
        </li>
    );
}