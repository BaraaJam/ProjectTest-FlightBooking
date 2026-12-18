package se.lexicon.flightbooking_api.ai;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;
import se.lexicon.flightbooking_api.dto.AvailableFlightDTO;
import se.lexicon.flightbooking_api.dto.BookFlightRequestDTO;
import se.lexicon.flightbooking_api.dto.FlightBookingDTO;
import se.lexicon.flightbooking_api.dto.FlightListDTO;
import se.lexicon.flightbooking_api.service.FlightBookingService;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class FlightBookingTools {

    private final FlightBookingService flightBookingService;
    private final Validator validator;

    @Tool(description = "Search available flights. All filters are optional. "
            + "Without filters it returns all available flights. "
            + "It never returns booked flights.")

    public List<AvailableFlightDTO> searchAvailableFlights(
            @ToolParam(required = false, description = "Flight number, for example FL002") String flightNumber,
            @ToolParam(required = false, description = "City name only, for example Paris. Never a flight number.") String destination,
            @ToolParam(required = false, description = "Maximum price in EUR") Double maxPrice,
            @ToolParam(required = false, description = "Departure date as yyyy-MM-dd") String departureDate) {

        LocalDate date = (departureDate == null || departureDate.isBlank()) ? null: LocalDate.parse(departureDate);
        return flightBookingService.findAvailableFlights().stream()
                .filter(f -> flightNumber == null || f.flightNumber().equalsIgnoreCase(flightNumber))
                .filter(f -> destination == null || f.destination().equalsIgnoreCase(destination))
                .filter(f -> maxPrice == null || f.price() <= maxPrice)
                .filter(f -> date == null || f.departureTime().toLocalDate().equals(date))
                .toList();
    }

    @Tool(description = "Book an available flight for a passenger. "
            + "Use only after the user has confirmed the booking summary with yes.")
    public FlightBookingDTO bookFlight(
            @ToolParam(description = "The flight id from the flight list. Not the flight number.") Long flightId,
            @ToolParam(description = "The passenger's full name, 2 to 100 characters") String passengerName,
            @ToolParam(description = "The passenger's email address") String passengerEmail) {
        BookFlightRequestDTO request = new BookFlightRequestDTO(passengerName, passengerEmail);
        Set<ConstraintViolation<BookFlightRequestDTO>> violations = validator.validate(request);
        if (!violations.isEmpty()) {
            String message = violations.stream()
                    .map(ConstraintViolation::getMessage)
                    .collect(Collectors.joining(", "));
            throw new IllegalArgumentException(message);
        }

        return flightBookingService.bookFlight(flightId, request);
    }

    @Tool(description = "Get all flights, both available and booked, with their status. "
            + "Use it when the user asks about a specific flight number.")
    public List<FlightListDTO> findAllFlights() {
        return flightBookingService.findAll();
    }

    @Tool(description = "Get all active bookings for a passenger email. "
            + "Use it to show the user's bookings or to find the flight to cancel.")
    public List<FlightBookingDTO> findBookingsByEmail(
            @ToolParam(description = "The email used for the booking") String email) {
        return flightBookingService.findBookingsByEmail(email);
    }

    @Tool(description = "Cancel a booked flight. The email must match the booking. "
            + "Use only after the user has confirmed the cancellation with yes.")
    public String cancelFlight(
            @ToolParam(description = "The flight id from the booking. Not the flight number.") Long flightId,
            @ToolParam(description = "The email used for the booking") String passengerEmail) {
        flightBookingService.cancelFlight(flightId, passengerEmail);
        return "Booking cancelled for flight id " + flightId;
    }
}
