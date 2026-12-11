package se.lexicon.flightbooking_api.service;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;
import se.lexicon.flightbooking_api.dto.ChatRequest;
import se.lexicon.flightbooking_api.dto.ChatResponse;


@Service
public class ChatService {

    private final ChatClient chatClient;

    public ChatService(ChatClient.Builder builder) {
        this.chatClient = builder.build();
    }

    public ChatResponse chat(ChatRequest request) {

        return new ChatResponse(
                chatClient.prompt()
                        .user(request.message())
                        .call()
                        .content()
        );
    }
}
