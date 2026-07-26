import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import * as signalR from '@microsoft/signalr';
import { environment } from '../shared/environment';
import { AuthService } from './auth.service';

export interface Conversation {
  id: number;
  visitorId: string;
  visitorName: string;
  status: string;
  pageUrl?: string;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string;
  messageCount: number;
}

export interface Message {
  id: number;
  conversationId: number;
  sender: string;        // "visitor" | "agent"
  senderName: string;
  content: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly api = environment.apiBaseUrl;
  private hub?: signalR.HubConnection;

  // Streams the dashboard subscribes to
  message$ = new Subject<Message>();
  newConversation$ = new Subject<Conversation>();
  conversationUpdated$ = new Subject<Conversation>();
  connectionState = signal<'disconnected' | 'connecting' | 'connected'>('disconnected');

  constructor(private http: HttpClient, private auth: AuthService) {}

  // REST: list all conversations
  listConversations(): Observable<Conversation[]> {
    return this.http.get<Conversation[]>(`${this.api}/api/conversations`);
  }

  // REST: get messages of a conversation
  getMessages(convId: number): Observable<Message[]> {
    return this.http.get<Message[]>(`${this.api}/api/conversations/${convId}/messages`);
  }

  closeConversation(convId: number): Observable<void> {
    return this.http.post<void>(`${this.api}/api/conversations/${convId}/close`, {});
  }

  // SignalR: connect as an agent
  async connect(): Promise<void> {
    if (this.hub) return;

    this.connectionState.set('connecting');

    this.hub = new signalR.HubConnectionBuilder()
      .withUrl(`${this.api}/hubs/chat`, {
        accessTokenFactory: () => this.auth.getToken() ?? ''
      })
      .withAutomaticReconnect()
      .build();

    // Wire events
    this.hub.on('ReceiveMessage', (m: Message) => this.message$.next(m));
    this.hub.on('NewConversation', (c: Conversation) => this.newConversation$.next(c));
    this.hub.on('ConversationUpdated', (c: Conversation) => this.conversationUpdated$.next(c));

    this.hub.onreconnecting(() => this.connectionState.set('connecting'));
    this.hub.onreconnected(async () => {
      this.connectionState.set('connected');
      await this.hub!.invoke('JoinAsAgent');
    });
    this.hub.onclose(() => this.connectionState.set('disconnected'));

    await this.hub.start();
    this.connectionState.set('connected');
    await this.hub.invoke('JoinAsAgent');
  }

  async joinConversation(convId: number) {
    await this.hub?.invoke('JoinConversation', convId);
  }

  async leaveConversation(convId: number) {
    await this.hub?.invoke('LeaveConversation', convId);
  }

  async sendAgentMessage(convId: number, content: string) {
    await this.hub?.invoke('SendAgentMessage', { conversationId: convId, content });
  }

  async disconnect() {
    if (this.hub) {
      await this.hub.stop();
      this.hub = undefined;
      this.connectionState.set('disconnected');
    }
  }
}
