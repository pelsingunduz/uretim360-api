import { extendedExpiry, SESSION_POLICY } from './session-policy';

const HOUR = 60 * 60 * 1000;

describe('extendedExpiry', () => {
  const created = new Date('2026-11-19T06:00:00Z');

  it('does not touch a session that still has more than half of its idle time', () => {
    const now = created.getTime() + 1 * HOUR;
    expect(
      extendedExpiry(
        {
          persistent: false,
          createdAt: created,
          expiresAt: new Date(created.getTime() + 8 * HOUR),
        },
        now,
      ),
    ).toBeNull();
  });

  it('slides an active normal session forward by the idle time', () => {
    const now = created.getTime() + 5 * HOUR;
    const next = extendedExpiry(
      {
        persistent: false,
        createdAt: created,
        expiresAt: new Date(created.getTime() + 8 * HOUR),
      },
      now,
    );
    expect(next?.getTime()).toBe(now + SESSION_POLICY.normal.idleMs);
  });

  it('never extends past the absolute maximum', () => {
    const now = created.getTime() + 20 * HOUR;
    const next = extendedExpiry(
      {
        persistent: false,
        createdAt: created,
        expiresAt: new Date(created.getTime() + 22 * HOUR),
      },
      now,
    );
    expect(next?.getTime()).toBe(
      created.getTime() + SESSION_POLICY.normal.maxMs,
    );
    expect(
      extendedExpiry(
        { persistent: false, createdAt: created, expiresAt: next! },
        created.getTime() + 23 * HOUR,
      ),
    ).toBeNull();
  });

  it('uses the long policy for remembered devices', () => {
    const now = created.getTime() + 20 * 24 * HOUR;
    const next = extendedExpiry(
      {
        persistent: true,
        createdAt: created,
        expiresAt: new Date(created.getTime() + 30 * 24 * HOUR),
      },
      now,
    );
    expect(next?.getTime()).toBe(now + SESSION_POLICY.persistent.idleMs);
  });
});
