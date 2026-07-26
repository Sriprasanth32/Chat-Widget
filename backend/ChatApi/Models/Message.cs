using System.ComponentModel.DataAnnotations;

namespace ChatApi.Models;

public class Message
{
    public long Id { get; set; }

    public int ConversationId { get; set; }
    public Conversation? Conversation { get; set; }

    /// <summary>"visitor" or "agent".</summary>
    [Required, MaxLength(10)]
    public string Sender { get; set; } = "visitor";

    /// <summary>Display name of who sent it (agent name or visitor name).</summary>
    [MaxLength(80)]
    public string SenderName { get; set; } = string.Empty;

    [Required]
    public string Content { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
