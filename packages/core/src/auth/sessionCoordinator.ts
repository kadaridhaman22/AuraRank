/**
 * Deterministic coordinator for active account transitions, sign-out resets,
 * and stale async response rejection across session/profile/quest loads.
 */
export interface ProfileLoadTicket {
  epoch: number;
  userId: string;
  profileSeq: number;
  questSeq: number;
}

export interface QuestLoadTicket {
  epoch: number;
  userId: string;
  questSeq: number;
}

export class AccountSessionCoordinator {
  private accountEpoch = 0;
  private profileSeq = 0;
  private questSeq = 0;
  private currentUserId: string | null = null;
  private authEventSeen = false;

  getUserId(): string | null {
    return this.currentUserId;
  }

  getEpoch(): number {
    return this.accountEpoch;
  }

  hasSeenAuthEvent(): boolean {
    return this.authEventSeen;
  }

  markAuthEventSeen(): void {
    this.authEventSeen = true;
  }

  applySessionUser(nextUserId: string | null): { userChanged: boolean; epoch: number } {
    const userChanged = nextUserId !== this.currentUserId;
    if (userChanged) {
      this.accountEpoch += 1;
      this.profileSeq += 1;
      this.questSeq += 1;
      this.currentUserId = nextUserId;
    }
    return { userChanged, epoch: this.accountEpoch };
  }

  signOut(): number {
    this.accountEpoch += 1;
    this.profileSeq += 1;
    this.questSeq += 1;
    this.currentUserId = null;
    return this.accountEpoch;
  }

  beginProfileLoad(userId: string): ProfileLoadTicket {
    this.profileSeq += 1;
    this.questSeq += 1;
    return {
      epoch: this.accountEpoch,
      userId,
      profileSeq: this.profileSeq,
      questSeq: this.questSeq,
    };
  }

  beginQuestLoad(userId: string): QuestLoadTicket {
    this.questSeq += 1;
    return {
      epoch: this.accountEpoch,
      userId,
      questSeq: this.questSeq,
    };
  }

  isTicketAccountCurrent(epoch: number, userId: string): boolean {
    return this.accountEpoch === epoch && this.currentUserId === userId;
  }

  isProfileTicketCurrent(ticket: ProfileLoadTicket): boolean {
    return (
      this.isTicketAccountCurrent(ticket.epoch, ticket.userId) &&
      this.profileSeq === ticket.profileSeq
    );
  }

  isQuestTicketCurrent(ticket: Pick<QuestLoadTicket, 'epoch' | 'userId' | 'questSeq'>): boolean {
    return (
      this.isTicketAccountCurrent(ticket.epoch, ticket.userId) &&
      this.questSeq === ticket.questSeq
    );
  }
}
