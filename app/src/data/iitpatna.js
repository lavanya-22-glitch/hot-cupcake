// IIT Patna, as described by the team. Hostel names and the gate rule come from students;
// mess timings are still placeholders until we confirm them.
export const CAMPUS = { id: 'iit-patna', name: 'IIT Patna', city: 'Bihta, Patna', students: '2000+' };

// Six hostels. Five have blocks A to D; the married hostel is a single block.
export const HOSTELS = [
  { id: 'cv-raman', name: 'CV Raman Hostel', blocks: ['A', 'B', 'C', 'D'] },
  { id: 'aryabhatta', name: 'Aryabhatta Hostel', blocks: ['A', 'B', 'C', 'D'] },
  { id: 'kalam', name: 'Kalam Hostel', blocks: ['A', 'B', 'C', 'D'] },
  { id: 'asima', name: 'Asima Hostel', blocks: ['A', 'B', 'C', 'D'] },
  { id: 'visvesvaraya', name: 'Visvesvaraya Hostel', blocks: ['A', 'B', 'C', 'D'] },
  { id: 'married', name: 'Married Hostel', blocks: [] },
];

// Two campus gates. Riders deliver up to outside the hostel until 10 PM. After that the gates
// are closed for students going out and for outsiders coming in.
export const GATES = ['Gate 1', 'Gate 2'];
export const CAMPUS_GATE_CLOSES = '22:00';

export const hostelById = (id) => HOSTELS.find((h) => h.id === id) ?? HOSTELS[0];
export const hostelLabel = (key, block) => {
  const h = hostelById(key);
  return block && h.blocks.length ? `${h.name}, Block ${block}` : h.name;
};
