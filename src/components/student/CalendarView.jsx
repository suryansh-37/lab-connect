import React from 'react';
import CalendarBoard from '../CalendarBoard';

const CalendarView = ({ setActiveSection }) => (
  <CalendarBoard
    onOpenMeetings={setActiveSection ? () => setActiveSection('meetings') : undefined}
    ctaLabel="View live classes"
  />
);

export default CalendarView;
