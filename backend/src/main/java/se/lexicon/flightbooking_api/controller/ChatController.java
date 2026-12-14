package se.lexicon.flightbooking_api.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;
import se.lexicon.flightbooking_api.dto.ChatRequest;
import se.lexicon.flightbooking_api.dto.ChatResponse;
import se.lexicon.flightbooking_api.service.ChatService;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping("/chat")
    public ChatResponse chat(@RequestBody @Valid ChatRequest request) {
        String reply = chatService.chat(request.conversationId(), request.message());
        return new ChatResponse(reply);
    }

    @PostMapping("/chat/stream")
    public Flux<String> chatStream(@RequestBody @Valid ChatRequest request) {
        return chatService.chatStream(request.conversationId(), request.message());
    }
}
