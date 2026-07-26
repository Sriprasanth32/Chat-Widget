using ChatApi.Data;
using ChatApi.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ChatApi.Controllers;

[ApiController]
[Route("api/conversations")]
public class ConversationsController : ControllerBase
{
    private readonly AppDbContext _db;
    public ConversationsController(AppDbContext db) => _db = db;

    // Agent: list all conversations
    [HttpGet]
    [Authorize]
    public async Task<IActionResult> List()
    {
        var convs = await _db.Conversations
            .OrderByDescending(c => c.UpdatedAt)
            .Take(200)
            .ToListAsync();

        var result = new List<ConversationDto>();
        foreach (var c in convs)
        {
            var last = await _db.Messages
                .Where(m => m.ConversationId == c.Id)
                .OrderByDescending(m => m.CreatedAt)
                .FirstOrDefaultAsync();
            var count = await _db.Messages.CountAsync(m => m.ConversationId == c.Id);
            result.Add(new ConversationDto(
                c.Id, c.VisitorId, c.VisitorName, c.Status, c.PageUrl,
                c.CreatedAt, c.UpdatedAt, last?.Content, count
            ));
        }
        return Ok(result);
    }

    // Agent: get messages of a conversation
    [HttpGet("{id:int}/messages")]
    [Authorize]
    public async Task<IActionResult> GetMessages(int id)
    {
        var conv = await _db.Conversations.FindAsync(id);
        if (conv is null) return NotFound();

        var msgs = await _db.Messages
            .Where(m => m.ConversationId == id)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync();

        return Ok(msgs.Select(m => new MessageDto(
            m.Id, m.ConversationId, m.Sender, m.SenderName, m.Content, m.CreatedAt
        )));
    }

    // Visitor (no auth): get their own conversation history by visitorId
    [HttpGet("by-visitor/{visitorId}")]
    public async Task<IActionResult> GetByVisitor(string visitorId)
    {
        var conv = await _db.Conversations
            .Where(c => c.VisitorId == visitorId)
            .OrderByDescending(c => c.UpdatedAt)
            .FirstOrDefaultAsync();

        if (conv is null) return Ok(new { conversation = (object?)null, messages = Array.Empty<MessageDto>() });

        var msgs = await _db.Messages
            .Where(m => m.ConversationId == conv.Id)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync();

        return Ok(new
        {
            conversation = new ConversationDto(conv.Id, conv.VisitorId, conv.VisitorName, conv.Status, conv.PageUrl, conv.CreatedAt, conv.UpdatedAt, null, msgs.Count),
            messages = msgs.Select(m => new MessageDto(m.Id, m.ConversationId, m.Sender, m.SenderName, m.Content, m.CreatedAt))
        });
    }

    // Agent: close a conversation
    [HttpPost("{id:int}/close")]
    [Authorize]
    public async Task<IActionResult> Close(int id)
    {
        var conv = await _db.Conversations.FindAsync(id);
        if (conv is null) return NotFound();
        conv.Status = "closed";
        conv.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok();
    }
}
