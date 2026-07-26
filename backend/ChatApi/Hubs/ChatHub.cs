using System.Security.Claims;
using ChatApi.Data;
using ChatApi.DTOs;
using ChatApi.Models;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace ChatApi.Hubs;

/// <summary>
/// SignalR hub powering the real-time chat.
///
/// Groups used:
///   "agents"             — all connected agents (they receive notifications about every conversation)
///   "conv-{id}"          — both the visitor of that conversation and any agent viewing it
///
/// Visitor methods (no auth required):
///   JoinAsVisitor(visitorId)          — joins their conversation group if one exists
///   SendVisitorMessage(payload)       — sends a message as the visitor
///
/// Agent methods (JWT required, see ChatHubAuth in Program.cs):
///   JoinAsAgent()                     — joins the "agents" group
///   JoinConversation(conversationId)  — joins a specific conversation to receive messages
///   LeaveConversation(conversationId) — leaves it
///   SendAgentMessage(payload)         — sends a reply
///
/// Client receives:
///   ReceiveMessage(MessageDto)        — a new message in a joined group
///   NewConversation(ConversationDto)  — agents notified when a visitor starts a new conversation
///   ConversationUpdated(ConversationDto)
/// </summary>
public class ChatHub : Hub
{
    private readonly AppDbContext _db;
    public ChatHub(AppDbContext db) => _db = db;

    // ---------------- Visitor side ----------------

    public async Task JoinAsVisitor(string visitorId)
    {
        var conv = await _db.Conversations
            .Where(c => c.VisitorId == visitorId && c.Status == "open")
            .FirstOrDefaultAsync();

        if (conv != null)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"conv-{conv.Id}");
        }
    }

    public record VisitorMessagePayload(string VisitorId, string VisitorName, string Content, string? PageUrl);

    public async Task SendVisitorMessage(VisitorMessagePayload payload)
    {
        if (string.IsNullOrWhiteSpace(payload.Content)) return;

        // Find or create an open conversation for this visitor
        var conv = await _db.Conversations
            .Where(c => c.VisitorId == payload.VisitorId && c.Status == "open")
            .FirstOrDefaultAsync();

        bool isNew = false;
        if (conv == null)
        {
            conv = new Conversation
            {
                VisitorId = payload.VisitorId,
                VisitorName = string.IsNullOrWhiteSpace(payload.VisitorName) ? "Anonymous" : payload.VisitorName,
                PageUrl = payload.PageUrl,
                Status = "open"
            };
            _db.Conversations.Add(conv);
            await _db.SaveChangesAsync();
            isNew = true;
            // Auto-join the visitor's connection to the conversation group
            await Groups.AddToGroupAsync(Context.ConnectionId, $"conv-{conv.Id}");
        }
        else
        {
            // Update visitor name if it changed
            if (!string.IsNullOrWhiteSpace(payload.VisitorName) && conv.VisitorName != payload.VisitorName)
                conv.VisitorName = payload.VisitorName;
        }

        var msg = new Message
        {
            ConversationId = conv.Id,
            Sender = "visitor",
            SenderName = conv.VisitorName,
            Content = payload.Content
        };
        _db.Messages.Add(msg);
        conv.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        var dto = new MessageDto(msg.Id, msg.ConversationId, msg.Sender, msg.SenderName, msg.Content, msg.CreatedAt);

        // Send to everyone in the conversation (visitor + any agent viewing it)
        await Clients.Group($"conv-{conv.Id}").SendAsync("ReceiveMessage", dto);

        // Notify all agents (so the conversation list updates / a new conversation appears)
        var convDto = ToDto(conv, msg.Content);
        if (isNew)
            await Clients.Group("agents").SendAsync("NewConversation", convDto);
        else
            await Clients.Group("agents").SendAsync("ConversationUpdated", convDto);
    }

    // ---------------- Agent side ----------------

    public async Task JoinAsAgent()
    {
        if (!IsAuthenticated()) return;
        await Groups.AddToGroupAsync(Context.ConnectionId, "agents");
    }

    public async Task JoinConversation(int conversationId)
    {
        if (!IsAuthenticated()) return;
        await Groups.AddToGroupAsync(Context.ConnectionId, $"conv-{conversationId}");
    }

    public async Task LeaveConversation(int conversationId)
    {
        if (!IsAuthenticated()) return;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"conv-{conversationId}");
    }

    public record AgentMessagePayload(int ConversationId, string Content);

    public async Task SendAgentMessage(AgentMessagePayload payload)
    {
        if (!IsAuthenticated()) return;
        if (string.IsNullOrWhiteSpace(payload.Content)) return;

        var conv = await _db.Conversations.FindAsync(payload.ConversationId);
        if (conv is null) return;

        var agentName = Context.User?.FindFirstValue("name") ?? "Agent";
        var msg = new Message
        {
            ConversationId = payload.ConversationId,
            Sender = "agent",
            SenderName = agentName,
            Content = payload.Content
        };
        _db.Messages.Add(msg);
        conv.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        var dto = new MessageDto(msg.Id, msg.ConversationId, msg.Sender, msg.SenderName, msg.Content, msg.CreatedAt);
        await Clients.Group($"conv-{conv.Id}").SendAsync("ReceiveMessage", dto);

        // Refresh the agent list
        await Clients.Group("agents").SendAsync("ConversationUpdated", ToDto(conv, msg.Content));
    }

    // ---------------- helpers ----------------

    private bool IsAuthenticated() => Context.User?.Identity?.IsAuthenticated == true;

    private static ConversationDto ToDto(Conversation c, string lastMessage) =>
        new(c.Id, c.VisitorId, c.VisitorName, c.Status, c.PageUrl, c.CreatedAt, c.UpdatedAt, lastMessage, 0);
}
