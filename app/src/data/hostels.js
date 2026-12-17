// Demo campus. In production this comes from the campus onboarding config
// (hostel list, mess timings, curfew) agreed with the college.
export const CAMPUS = { id: 'demo-campus', name: 'Demo Institute of Technology', city: 'Your city' };

export const HOSTELS = [
  {
    id: 'h-kaveri', name: 'Kaveri Hostel', type: 'Women', curfew: '20:00',
    mealTimes: { breakfast: '07:30', lunch: '12:30', snacks: '17:00', dinner: '19:30' },
  },
  {
    id: 'h-ganga', name: 'Ganga Hostel', type: 'Men', curfew: '22:00',
    mealTimes: { breakfast: '07:30', lunch: '12:45', snacks: '17:00', dinner: '20:00' },
  },
  {
    id: 'h-narmada', name: 'Narmada Hostel', type: 'Co-ed PG block', curfew: null,
    mealTimes: { breakfast: '08:00', lunch: '13:00', snacks: '17:30', dinner: '20:30' },
  },
];

export const hostelById = (id) => HOSTELS.find((h) => h.id === id) ?? HOSTELS[0];
