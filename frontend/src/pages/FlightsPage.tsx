import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronUp, Lock, Plane, PlaneTakeoff, Ticket } from "lucide-react";
import { getAllFlights, getAvailableFlights } from "../api/flights";
import BookingForm from "../components/BookingForm";
import FlightListHeader from "../components/FlightListHeader";
import FlightRow from "../components/FlightRow";
import Toast from "../components/Toast";
import { readCache, writeCache } from "../lib/cache";
import type { AvailableFlight, Flight } from "../api/types";
import { onFlightsChanged } from "../lib/flightEvents";

type FlightListRow = {
    flight: Flight | AvailableFlight;
    shown: boolean;
};

export default function FlightsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const filterAvailable = searchParams.get("available") === "true";
    const cacheKey = filterAvailable ? "flights:available" : "flights:all";
    const cached = readCache<Flight[] | AvailableFlight[]>(cacheKey);

    const [flights, setFlights] = useState<(Flight | AvailableFlight)[]>(cached ?? []);
    const [isInitialLoading, setIsInitialLoading] = useState(cached === undefined);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [apiError, setApiError] = useState<string>("");
    const [selectedFlight, setSelectedFlight] = useState<Flight | AvailableFlight | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [successMessage, setSuccessMessage] = useState("");
    const hasLoaded = useRef(cached !== undefined);

    const visibleFlights = useMemo(
        () =>
            filterAvailable
                ? flights.filter((flight) => !("status" in flight) || flight.status === "AVAILABLE")
                : flights,
        [flights, filterAvailable]
    );
    const visibleIndexById = useMemo(
        () => new Map(visibleFlights.map((flight, index) => [flight.id, index])),
        [visibleFlights]
    );
    const [listRows, setListRows] = useState<FlightListRow[]>(() =>
        visibleFlights.map((flight) => ({ flight, shown: true }))
    );


    useEffect(() => {
        let cancelled = false;
        let slowTimer: number | undefined;

        const load = async () => {
            // Only dim the list if the request is actually slow.
            // A fast refetch must not blink the content.
            if (hasLoaded.current) {
                slowTimer = window.setTimeout(() => setIsRefreshing(true), 150);
            } else {
                setIsInitialLoading(true);
            }

            try {
                const data = filterAvailable
                    ? await getAvailableFlights()
                    : await getAllFlights();
                if (cancelled) return;
                setFlights(data);
                writeCache(cacheKey, data);
                setApiError("");
            } catch (err) {
                if (cancelled) return;
                setApiError(err instanceof Error ? err.message : "Something went wrong");
                console.error(err);
            } finally {
                if (slowTimer) window.clearTimeout(slowTimer);
                if (!cancelled) {
                    hasLoaded.current = true;
                    setIsInitialLoading(false);
                    setIsRefreshing(false);
                }
            }
        };
        void load();

        return () => {
            cancelled = true;
            if (slowTimer) window.clearTimeout(slowTimer);
        };
    }, [cacheKey, filterAvailable, reloadKey]);

    useEffect(() => onFlightsChanged(() => setReloadKey((k) => k + 1)), []);

    // Keep filtered-out rows mounted long enough to collapse. Rows entering later
    // animate from Tailwind's starting: state, so remounting never skips the transition.
    useEffect(() => {
        const targetIndex = visibleIndexById;
        const startFrame = requestAnimationFrame(() => {
            setListRows((prev) => {
                const previousIds = new Set(prev.map((row) => row.flight.id));
                const next = prev.map((row) => {
                    const index = targetIndex.get(row.flight.id);
                    if (index === undefined) {
                        return row.shown ? { ...row, shown: false } : row;
                    }
                    const flight = visibleFlights[index];
                    return row.shown && row.flight === flight
                        ? row
                        : { ...row, flight, shown: true };
                });

                visibleFlights.forEach((flight, index) => {
                    if (previousIds.has(flight.id)) return;
                    const insertAt = next.findIndex((row) => {
                        const rowIndex = targetIndex.get(row.flight.id);
                        return rowIndex !== undefined && rowIndex > index;
                    });
                    const newRow = { flight, shown: true };
                    if (insertAt === -1) {
                        next.push(newRow);
                    } else {
                        next.splice(insertAt, 0, newRow);
                    }
                });

                return next;
            });
        });

        const timer = window.setTimeout(() => {
            setListRows((prev) => {
                const next = prev.filter((row) => targetIndex.has(row.flight.id));
                return next.length === prev.length ? prev : next;
            });
        }, 650);

        return () => {
            cancelAnimationFrame(startFrame);
            window.clearTimeout(timer);
        };
    }, [visibleFlights, visibleIndexById]);

    // keep the URL in sync so the filter survives a refresh and a shared link
    const handleFilterChange = (checked: boolean) => {
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            if (checked) {
                next.set("available", "true");
            } else {
                next.delete("available");
            }
            return next;
        }, { replace: true });
    };

    if (isInitialLoading) {
        return (
            <div className="space-y-6">
                <div>
                    <div className="h-5 w-40 animate-pulse rounded-md bg-white/70" />
                    <div className="mt-3 h-8 w-32 animate-pulse rounded-md bg-white/70" />
                    <div className="mt-2 h-4 w-24 animate-pulse rounded-md bg-white/60" />
                </div>

                <div className="overflow-hidden rounded-md border border-white/60 bg-white/60 backdrop-blur">
                    {[0, 1, 2, 3, 4].map((row) => (
                        <div
                            key={row}
                            className="flex items-center gap-4 border-b border-white/40 px-5 py-4 last:border-0"
                        >
                            <div className="h-4 w-16 animate-pulse rounded-md bg-slate-200/70" />
                            <div className="h-4 flex-1 animate-pulse rounded-md bg-slate-200/60" />
                            <div className="h-8 w-28 animate-pulse rounded-md bg-slate-200/70" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (apiError && flights.length === 0) {
        return (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {apiError}
            </p>
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-5">
                <div>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/60 bg-white/55 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600 backdrop-blur">
                        <PlaneTakeoff size={12} aria-hidden />
                        Flight reservation
                    </span>
                    <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
                        Flights
                    </h1>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
                        <Plane size={13} className="text-slate-400" aria-hidden />
                        <span>
                            <span className="tabular-nums">{visibleFlights.length}</span>{" "}
                            {visibleFlights.length === 1 ? "flight" : "flights"}
                        </span>
                        {isRefreshing && (
                            <span className="text-xs text-slate-400">Updating...</span>
                        )}
                    </p>
                </div>

                <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-md border border-white/60 bg-white/70 px-4 py-2 text-[13px] font-medium text-slate-700 backdrop-blur">
                    <input
                        type="checkbox"
                        checked={filterAvailable}
                        onChange={(e) => handleFilterChange(e.target.checked)}
                        className="h-4 w-4 cursor-pointer accent-slate-900"
                    />
                    Available only
                </label>
            </header>

            {apiError && (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {apiError}
                </p>
            )}

            {successMessage && (
                <Toast
                    key={successMessage}
                    message={successMessage}
                    onClose={() => setSuccessMessage("")}
                />
            )}

            {listRows.length === 0 ? (
                <p className="animate-fade-in rounded-md border border-white/60 bg-white/80 px-4 py-6 text-center text-sm text-slate-600 backdrop-blur">
                    No flights available.
                </p>
            ) : (
                <div
                    className={`overflow-hidden rounded-md border border-white/60 bg-linear-to-b from-white/40 to-white/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_10px_30px_-15px_rgba(15,23,42,0.3)] backdrop-blur-2xl backdrop-saturate-150 transition-opacity duration-200 ${
                        isRefreshing ? "opacity-60" : "opacity-100"
                    }`}
                >
                    <FlightListHeader />

                    <ul>
                        {listRows.map((row) => {
                            const { flight } = row;
                            const status = "status" in flight ? flight.status : "AVAILABLE";
                            const canBook = status === "AVAILABLE";
                            const isOpen = selectedFlight?.id === flight.id;

                            return (
                                <FlightRow
                                    key={flight.id}
                                    flightNumber={flight.flightNumber}
                                    destination={flight.destination}
                                    departureTime={flight.departureTime}
                                    arrivalTime={flight.arrivalTime}
                                    price={flight.price}
                                    status={status}
                                    collapsible
                                    shown={row.shown}
                                    divider={(visibleIndexById.get(flight.id) ?? 0) > 0}
                                    action={
                                        <button
                                            disabled={!canBook}
                                            onClick={() => {
                                                setSuccessMessage("");
                                                setSelectedFlight((current) =>
                                                    current?.id === flight.id ? null : flight
                                                );
                                            }}
                                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 md:w-28"
                                        >
                                            {isOpen ? (
                                                <>
                                                    <ChevronUp size={14} aria-hidden />
                                                    Close
                                                </>
                                            ) : canBook ? (
                                                <>
                                                    <Ticket size={14} aria-hidden />
                                                    Book
                                                </>
                                            ) : (
                                                <>
                                                    <Lock size={12} aria-hidden />
                                                    Booked
                                                </>
                                            )}
                                        </button>
                                    }
                                    footer={
                                        /*
                                            The form stays mounted so the collapse can animate.
                                            `inert` keeps the hidden fields out of the tab order.
                                        */
                                        <div
                                            className={`grid transition-all duration-300 ease-out ${
                                                isOpen
                                                    ? "grid-rows-[1fr] opacity-100"
                                                    : "grid-rows-[0fr] opacity-0"
                                            }`}
                                        >
                                            <div className="overflow-hidden">
                                                <div className="px-5 pb-5" inert={!isOpen}>
                                                    <BookingForm
                                                        flight={flight}
                                                        onSuccess={(booking) => {
                                                            setSelectedFlight(null);
                                                            setSuccessMessage(
                                                                `Booked ${booking.flightNumber} to ${booking.destination}`
                                                            );
                                                            setReloadKey((key) => key + 1);
                                                        }}
                                                        onCancel={() => setSelectedFlight(null)}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    }
                                />
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}
