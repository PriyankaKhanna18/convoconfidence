import type { Noise } from './index';

// Who the learner can practice with. Each persona has a few ready-made
// situations; the learner can also describe their own.

export type Scenario = { id: string; title: string; goals: string[]; opener: string; fallback: string[]; phrases?: string[] };

export type Persona = {
  id: string;
  name: string;
  /** How the AI should play them. */
  role: string;
  setting: string;
  noise: Noise;
  color: 'brand' | 'mint' | 'sky' | 'lemon' | 'grape';
  emoji: string;
  scenarios: Scenario[];
};

export const PERSONAS: Persona[] = [
  {
    id: 'barista',
    name: 'Barista',
    role: 'a barista at a busy café',
    setting: 'A café counter with a short line.',
    noise: 'medium',
    color: 'brand',
    emoji: '☕',
    scenarios: [
      { id: 'order', title: 'Order a drink', goals: ['Take their order', 'Ask size, milk, and for here or to go', 'Tell them the total'], opener: 'Hi there! What can I get started for you?', fallback: ['Sure. What size?', 'For here or to go?', "Great, that'll be $5.25."], phrases: ['Can I get a medium latte, please?'] },
      { id: 'wrong', title: 'Your order is wrong', goals: ['Hand them the wrong drink by mistake', 'Listen to their complaint and fix it politely'], opener: "Here's your iced americano! Have a good one.", fallback: ['Oh no, sorry about that. What did you order?', "I'll remake that right away."], phrases: ['Sorry, I think I ordered a hot latte.'] },
    ],
  },
  {
    id: 'cashier',
    name: 'Cashier',
    role: 'a cashier at a grocery store',
    setting: 'A grocery store checkout.',
    noise: 'medium',
    color: 'mint',
    emoji: '🛒',
    scenarios: [
      { id: 'checkout', title: 'Check out', goals: ['Ask if they found everything', 'Ask about a bag and a rewards card', 'Ask how they want to pay'], opener: 'Hi! Did you find everything okay today?', fallback: ['Do you need a bag?', 'Do you have a rewards card with us?', 'Card or cash?'] },
      { id: 'return', title: 'Return an item', goals: ['Ask why they want to return it', 'Ask for the receipt', 'Offer a refund or exchange'], opener: 'Hi, how can I help you?', fallback: ['Sure. What was wrong with it?', 'Do you have the receipt?', 'Would you like a refund or an exchange?'] },
    ],
  },
  {
    id: 'professor',
    name: 'Professor',
    role: 'a university professor holding office hours, busy but kind',
    setting: "The professor's office during office hours.",
    noise: 'off',
    color: 'grape',
    emoji: '🎓',
    scenarios: [
      { id: 'extension', title: 'Ask for an extension', goals: ['Ask what brings them in', 'Ask why they need more time', 'Agree to a new date with a condition'], opener: 'Come on in! What can I do for you?', fallback: ['I see. What happened?', 'Okay. When do you think you can turn it in?'] },
      { id: 'confused', title: "Ask about something you didn't understand", goals: ['Ask what topic is confusing', 'Explain it simply', 'Check they understood'], opener: 'Hi there, come on in. What questions do you have?', fallback: ['Sure. Which part was confusing?', 'Does that make more sense now?'] },
    ],
  },
  {
    id: 'receptionist',
    name: 'Receptionist',
    role: "a front-desk receptionist at a doctor's office",
    setting: "The front desk of a doctor's office.",
    noise: 'low',
    color: 'sky',
    emoji: '🏥',
    scenarios: [
      { id: 'checkin', title: 'Check in for an appointment', goals: ['Ask their name and date of birth', 'Ask for their insurance card', 'Tell them to take a seat'], opener: 'Good morning! Are you checking in?', fallback: ["Great. What's your name and date of birth?", 'Can I see your insurance card?', "Perfect, have a seat and we'll call you soon."] },
      { id: 'book', title: 'Book an appointment by phone', goals: ['Answer the phone', 'Find out the reason for the visit', 'Offer two time slots and confirm one'], opener: "Thanks for calling Lakeside Medical, this is Dana. How can I help you?", fallback: ['Sure. What is the visit for?', 'I have Tuesday at 10 or Thursday at 3. Which works better?'] },
    ],
  },
  {
    id: 'landlord',
    name: 'Landlord',
    role: 'a landlord, friendly but busy',
    setting: 'A phone call with your landlord.',
    noise: 'off',
    color: 'lemon',
    emoji: '🏠',
    scenarios: [
      { id: 'repair', title: 'Report a repair', goals: ['Ask what the problem is', 'Ask when it started', 'Arrange a time for a repair'], opener: 'Hello, this is Mike. What can I do for you?', fallback: ['Oh, okay. When did that start?', 'I can send someone Thursday morning. Does that work?'] },
    ],
  },
  {
    id: 'interviewer',
    name: 'Interviewer',
    role: 'a hiring manager doing a first-round interview',
    setting: 'A video interview for an entry-level job.',
    noise: 'off',
    color: 'grape',
    emoji: '💼',
    scenarios: [
      { id: 'intro', title: 'Tell me about yourself', goals: ['Ask them to introduce themselves', 'Ask one follow-up about their experience', 'Ask if they have any questions'], opener: 'Thanks for joining! To start, tell me a little about yourself.', fallback: ['Interesting. Can you tell me more about that experience?', 'Do you have any questions for me?'] },
    ],
  },
  {
    id: 'classmate',
    name: 'Classmate',
    role: 'a friendly classmate',
    setting: 'Before class starts.',
    noise: 'low',
    color: 'mint',
    emoji: '🙋',
    scenarios: [
      { id: 'meet', title: 'Meet someone new', goals: ['Introduce yourself', 'Find something you have in common', 'Suggest studying together sometime'], opener: "Hey, I don't think we've met. I'm Sam.", fallback: ['Nice to meet you! What are you studying?', 'Cool. Want to study together before the exam?'] },
    ],
  },
  {
    id: 'coworker',
    name: 'Coworker',
    role: 'a friendly coworker',
    setting: 'The office kitchen on a Monday morning.',
    noise: 'low',
    color: 'sky',
    emoji: '🧑‍💼',
    scenarios: [
      { id: 'weekend', title: 'Monday small talk', goals: ['Ask about their weekend', 'Share something about yours', 'Mention a meeting later today'], opener: 'Morning! How was your weekend?', fallback: ['Nice! Mine was pretty quiet.', 'Are you going to the team meeting at two?'] },
    ],
  },
];

export const findPersona = (id: string) => PERSONAS.find((p) => p.id === id);

export type Difficulty = 'gentle' | 'normal' | 'busy';
export const DIFFICULTY: Record<Difficulty, { label: string; sub: string; style: string }> = {
  gentle: { label: 'Gentle', sub: 'Patient, speaks slowly', style: 'Be very patient and encouraging. Use simple words and short sentences. Give the learner time.' },
  normal: { label: 'Normal', sub: 'Like a typical day', style: 'Speak like a typical friendly person would on a normal day.' },
  busy: { label: 'Busy', sub: 'Quick and a bit rushed', style: 'You are busy and a little rushed. Keep replies short and quick, use casual everyday expressions, but stay polite.' },
};
