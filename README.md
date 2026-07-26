# Chat Widget

Self-hosted live chat: an embeddable JS widget for visitor-facing sites, an
agent dashboard to reply from, and a .NET backend tying both together over
REST + SignalR.

**Stack:** .NET 8 Web API · SignalR · Angular 17 · SQLite · vanilla JS widget

## Structure

```
backend/ChatApi/   ASP.NET Core API — auth, conversations, SignalR hub
frontend/          Angular agent dashboard (login, conversation list, chat pane)
widget/            widget.js — the embeddable script + a local test page
```

## Running it

Backend:
```bash
cd backend/ChatApi
dotnet restore
dotnet ef database update   # creates chatapi.db on first run
dotnet run
```
Runs on `http://localhost:5000`. Also serves `widget.js` as a static file at
`http://localhost:5000/widget.js`, and Swagger at `/swagger` in dev.

Frontend:
```bash
cd frontend
npm install
npm start
```
Runs on `http://localhost:4200`.

## Trying it end to end

1. Open the dashboard, register an agent account, log in.
2. Open `widget/demo.html` in a browser (or embed the two `<script>` tags
   below on any other page) and send a message from the chat bubble.
3. The conversation shows up live in the dashboard — reply from there and it
   appears back in the widget instantly.

Embedding the widget anywhere else:
```html
<script src="http://localhost:5000/widget.js"></script>
<script>
  ChatWidget.init({ apiUrl: 'http://localhost:5000' });
</script>
```

## Notes

- Visitors aren't authenticated — they're identified by a UUID the widget
  stores in `localStorage`, which is how returning visitors see their history.
- Agents authenticate with a JWT. Since SignalR can't send custom headers on
  a WebSocket handshake, the token is passed as `?access_token=...` instead.
- Closing a conversation in the dashboard means the widget won't restore that
  thread next time — the visitor's next message starts a new one.
- Before deploying anywhere real, replace the placeholder `Jwt:Key` in
  `backend/ChatApi/appsettings.json` with an actual secret.
