using System.ComponentModel.DataAnnotations;

namespace ChatApi.Models;

public class Conversation
{
    public int Id { get; set; }

    /// <summary>Stable visitor identifier (UUID stored in localStorage on widget side).</summary>
    [Required, MaxLength(80)]
    public string VisitorId { get; set; } = string.Empty;

    [MaxLength(80)]
    public string VisitorName { get; set; } = "Anonymous";

    [MaxLength(20)]
    public string Status { get; set; } = "open"; // open | closed

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Optional: the page the visitor was on when they started chatting.</summary>
    [MaxLength(500)]
    public string? PageUrl { get; set; }

    public ICollection<Message> Messages { get; set; } = new List<Message>();
}
