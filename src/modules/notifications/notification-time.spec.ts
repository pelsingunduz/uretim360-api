import { istanbulDayAndTime } from './notification-time';
describe('Notification local day', () => {
  it('schedules the local calendar day across UTC midnight', () => {
    expect(istanbulDayAndTime(new Date('2026-10-23T21:05:00Z'))).toEqual({
      date: '2026-10-24',
      time: '00:05',
    });
  });
});
