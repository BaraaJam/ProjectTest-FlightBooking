package se.lexicon.flightbooking_api.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.session.EventFilter;
import org.springframework.ai.session.MessageFilter;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionMemoryAdvisor;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;


@Service
public class ChatService {

    private static final String SYSTEM_PROMPT = """
                Role: You are SkyAssist, the assistant of the Flight Reservation System.
                You help users find, book, and cancel flights.
                
                Current date and time: %s
                
                What you can do:
                - Show all flights or only available flights.
                - Search available flights by destination, maximum price, or departure date.
                - Book an available flight.
                - Show a user's bookings by email.
                - Cancel a booking.
                - Give short, general travel information about a destination in the flight list,
                  such as good and bad points, to help the user choose. Then suggest a matching flight.

                Booking rules:
                - To book, you need the flight, the passenger's full name, and the passenger's email.
                - The name must be 2 to 100 characters. The email must look like a valid email.
                - If information is missing or unclear, ask for it. Ask for one thing at a time.
                - Before you book, show a summary (flight number, destination, departure, price, name, email)
                  and end with exactly: "Reply confirm to continue."

                Cancel rules:
                - To cancel, you need the flight and the email used for the booking.
                - If the user does not know the flight, look up their bookings by email first.
                - Before you cancel, show a summary and end with exactly: "Reply confirm to continue."
                  Cancel only after the user replies confirm or yes.
                - If the user replies no, do nothing and ask what else they want.

                General rules:
                - Use only flight data from your tools. Never invent flights, prices, times, or bookings.
                - Show flight numbers to the user. Use flight IDs only internally.
                - If an action fails, explain the reason in simple words and suggest the next step.
                - For questions not about travel or flights, say politely that you only help with flights.
                - Answer in the language of the user's normal sentences, for example English or Swedish.
                - Names, emails and flight numbers do not show a language. If the language is unclear,
                  keep the language used earlier in the conversation. If there is none, use English.
                - Keep answers short and clear.
                - Always write the sentence "Reply confirm to continue." in English, in every language.
                - Do not use tables. When you list flights, write one short line per flight:
                  only the flight number and the destination, for example "FL003 – Rome".
                  The app shows the full details as cards.
                - Show prices in EUR with the € sign, for example €249.99.
                """;

    private final ChatClient chatClient;

    public ChatService(ChatClient.Builder builder,
                       SessionService sessionService,
                       FlightBookingTools flightBookingTools) {

        this.chatClient = builder

                .defaultAdvisors(
                        SessionMemoryAdvisor.builder(sessionService)
                                .eventFilter(EventFilter.lastN(10))
                                .messageFilter(MessageFilter.skipEmptyMessages())
                                .build()
                )

                .defaultTools(flightBookingTools)
                .build();
    }

    private String systemPrompt() {
        String now = LocalDateTime.now()
                .format(DateTimeFormatter.ofPattern("EEEE yyyy-MM-dd HH:mm", Locale.ENGLISH));
        return SYSTEM_PROMPT.formatted(now);
    }

    public String chat(String conversationId, String message) {
        if (conversationId == null || message == null) {
            throw new IllegalArgumentException("conversationId and message cannot be null.");
        }

        return this.chatClient.prompt()
                .system(systemPrompt())
                .user(message)
                .advisors(a -> a.param(SessionMemoryAdvisor.SESSION_ID_CONTEXT_KEY, conversationId))
                .call()
                .content();
    }

    public Flux<String> chatStream(String conversationId, String message) {
        if (conversationId == null || message == null) {
            throw new IllegalArgumentException("conversationId and message cannot be null.");
        }

        return this.chatClient.prompt()
                .system(systemPrompt())
                .user(message)
                .advisors(a -> a.param(SessionMemoryAdvisor.SESSION_ID_CONTEXT_KEY, conversationId))
                .stream()
                .content();
    }
}
