import { describe, expect, it } from 'vitest';
import { AccountSessionCoordinator } from '../src';

describe('AccountSessionCoordinator sign-out & account-switch guards', () => {
  it('invalidates slow in-flight profile and quest loads after sign-out', () => {
    const coordinator = new AccountSessionCoordinator();
    const userA = '11111111-1111-4111-8111-111111111111';

    const snapA = coordinator.applySessionUser(userA);
    expect(snapA.userChanged).toBe(true);

    const ticketA = coordinator.beginProfileLoad(userA);
    expect(coordinator.isProfileTicketCurrent(ticketA)).toBe(true);
    expect(coordinator.isQuestTicketCurrent(ticketA)).toBe(true);

    // User A signs out while profile/quest fetch is still in flight
    coordinator.signOut();
    expect(coordinator.getUserId()).toBeNull();
    expect(coordinator.isProfileTicketCurrent(ticketA)).toBe(false);
    expect(coordinator.isQuestTicketCurrent(ticketA)).toBe(false);
  });

  it('rejects stale Account A loads when Account B signs in', () => {
    const coordinator = new AccountSessionCoordinator();
    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';

    coordinator.applySessionUser(userA);
    const ticketA = coordinator.beginProfileLoad(userA);

    const snapB = coordinator.applySessionUser(userB);
    expect(snapB.userChanged).toBe(true);
    const ticketB = coordinator.beginProfileLoad(userB);

    // Stale Account A ticket must be rejected while Account B ticket stays current
    expect(coordinator.isProfileTicketCurrent(ticketA)).toBe(false);
    expect(coordinator.isQuestTicketCurrent(ticketA)).toBe(false);
    expect(coordinator.isProfileTicketCurrent(ticketB)).toBe(true);

    // A newer manual refresh supersedes an earlier profile ticket for the same user
    const refreshTicketB = coordinator.beginProfileLoad(userB);
    expect(coordinator.isProfileTicketCurrent(ticketB)).toBe(false);
    expect(coordinator.isProfileTicketCurrent(refreshTicketB)).toBe(true);
  });

  it('prevents delayed getSession() from overwriting a newer onAuthStateChange event', () => {
    const coordinator = new AccountSessionCoordinator();
    const userB = '22222222-2222-4222-8222-222222222222';

    expect(coordinator.hasSeenAuthEvent()).toBe(false);
    coordinator.markAuthEventSeen();
    coordinator.applySessionUser(userB);

    // Boot handler checks hasSeenAuthEvent() before applying cached session
    expect(coordinator.hasSeenAuthEvent()).toBe(true);
    expect(coordinator.getUserId()).toBe(userB);
  });
});
