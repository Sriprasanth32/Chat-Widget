using System.ComponentModel.DataAnnotations;

namespace ChatApi.DTOs;

public record RegisterDto(
    [Required, EmailAddress] string Email,
    [Required, MinLength(6)] string Password,
    [Required] string DisplayName
);

public record LoginDto(
    [Required, EmailAddress] string Email,
    [Required] string Password
);

public record AuthResponse(string Token, string Email, string DisplayName);

public record ConversationDto(
    int Id,
    string VisitorId,
    string VisitorName,
    string Status,
    string? PageUrl,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string? LastMessage,
    int MessageCount
);

public record MessageDto(
    long Id,
    int ConversationId,
    string Sender,
    string SenderName,
    string Content,
    DateTime CreatedAt
);
