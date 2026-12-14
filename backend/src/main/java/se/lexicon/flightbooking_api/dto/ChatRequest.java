package se.lexicon.flightbooking_api.dto;

import jakarta.validation.constraints.NotBlank;

public record ChatRequest(

        @NotBlank(message = "conversationId cannot be blank")
        String conversationId,

        @NotBlank(message = "Message cannot be blank")
        String message
) {
}
