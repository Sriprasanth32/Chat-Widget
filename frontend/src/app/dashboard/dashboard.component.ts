import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService, Conversation, Message } from '../services/chat.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="dashboard">
      <div class="conv-list">
        <div class="conv-list-header">
          <strong>Conversations</strong>
          <span class="status-dot" [class]="chat.connectionState()">{{ chat.connectionState() }}</span>
        </div>

        <div *ngIf="conversations.length === 0" class="conv-empty">
          No conversations yet. Open <code>widget/demo.html</code> and send a message.
        </div>

        <div *ngFor="let c of conversations"
             class="conv-item"
             [class.active]="active?.id === c.id"
             (click)="select(c)">
          <div class="name">
            {{ c.visitorName }}
            <span class="badge" [class.badge-open]="c.status === 'open'" [class.badge-closed]="c.status === 'closed'">
              {{ c.status }}
            </span>
          </div>
          <div class="last">{{ c.lastMessage || '(no messages yet)' }}</div>
          <div class="time">{{ c.updatedAt | date:'short' }}</div>
        </div>
      </div>

      <div class="chat-pane">
        <div *ngIf="!active" class="empty-state">
          <svg class="glyph" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <div style="margin-top: 12px;">Select a conversation to start chatting</div>
        </div>

        <ng-container *ngIf="active">
          <div class="chat-header">
            <div>
              <strong>{{ active.visitorName }}</strong>
              <div class="muted chat-sub">
                Started {{ active.createdAt | date:'medium' }}
                <span *ngIf="active.pageUrl"> · from {{ active.pageUrl }}</span>
              </div>
            </div>
            <div>
              <button class="btn btn-secondary" (click)="close()" *ngIf="active.status === 'open'">
                Close conversation
              </button>
            </div>
          </div>

          <div class="chat-messages" #scroller>
            <div *ngFor="let m of messages"
                 class="msg"
                 [class.msg-visitor]="m.sender === 'visitor'"
                 [class.msg-agent]="m.sender === 'agent'">
              {{ m.content }}
              <div class="meta">{{ m.senderName }} · {{ m.createdAt | date:'shortTime' }}</div>
            </div>
          </div>

          <div class="chat-input">
            <input [(ngModel)]="draft"
                   (keyup.enter)="send()"
                   placeholder="Type your reply…"
                   [disabled]="active.status !== 'open'" />
            <button class="btn btn-primary"
                    (click)="send()"
                    [disabled]="!draft.trim() || active.status !== 'open'">
              Send
            </button>
          </div>
        </ng-container>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit, OnDestroy {
  conversations: Conversation[] = [];
  messages: Message[] = [];
  active: Conversation | null = null;
  draft = '';
  private subs: Subscription[] = [];

  @ViewChild('scroller') scroller?: ElementRef<HTMLDivElement>;

  constructor(public chat: ChatService) {}

  async ngOnInit() {
    this.chat.listConversations().subscribe(list => this.conversations = list);
    await this.chat.connect();

    this.subs.push(this.chat.message$.subscribe(m => {
      if (this.active && m.conversationId === this.active.id) {
        this.messages.push(m);
        this.scrollDown();
      }
    }));

    this.subs.push(this.chat.newConversation$.subscribe(c => {
      const exists = this.conversations.find(x => x.id === c.id);
      if (!exists) this.conversations.unshift(c);
    }));

    this.subs.push(this.chat.conversationUpdated$.subscribe(c => {
      const i = this.conversations.findIndex(x => x.id === c.id);
      if (i >= 0) this.conversations[i] = { ...this.conversations[i], ...c };
      else this.conversations.unshift(c);
      this.conversations.sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
    }));
  }

  async ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
    await this.chat.disconnect();
  }

  async select(c: Conversation) {
    if (this.active) await this.chat.leaveConversation(this.active.id);
    this.active = c;
    this.messages = [];
    this.chat.getMessages(c.id).subscribe(msgs => {
      this.messages = msgs;
      this.scrollDown();
    });
    await this.chat.joinConversation(c.id);
  }

  async send() {
    if (!this.active || !this.draft.trim()) return;
    await this.chat.sendAgentMessage(this.active.id, this.draft.trim());
    this.draft = '';
  }

  async close() {
    if (!this.active) return;
    this.chat.closeConversation(this.active.id).subscribe(() => {
      if (this.active) this.active.status = 'closed';
      const i = this.conversations.findIndex(c => c.id === this.active?.id);
      if (i >= 0) this.conversations[i].status = 'closed';
    });
  }

  private scrollDown() {
    setTimeout(() => {
      if (this.scroller) this.scroller.nativeElement.scrollTop = this.scroller.nativeElement.scrollHeight;
    }, 30);
  }
}
