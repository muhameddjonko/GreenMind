// Reference data seeded into a fresh database.
// Therapist listings are fictional sample data for demo purposes.

// Each prompt: [English, Bosnian]
export const PROMPTS = {
  gratitude: [
    ["What's one thing that brought you peace today?", 'Šta ti je danas donijelo mir?'],
    ['Describe a moment when you felt truly grateful.', 'Opiši trenutak kada si bio/la iskreno zahvalan/na.'],
    ['Name three small things that went right today, however tiny.', 'Navedi tri male stvari koje su danas krenule kako treba, koliko god sitne bile.'],
    ['Who is someone you are thankful for, and have you told them?', 'Kome si zahvalan/na i jesi li mu/joj to rekao/la?'],
    ['What is something about your body or health you can appreciate today?', 'Šta danas možeš cijeniti kod svog tijela ili zdravlja?'],
  ],
  reflection: [
    ['What emotions are you experiencing right now, and why?', 'Koje emocije trenutno osjećaš i zašto?'],
    ['What took most of your energy today? Was it worth it?', 'Šta ti je danas oduzelo najviše energije? Je li vrijedilo?'],
    ['If today had a title, what would it be?', 'Da današnji dan ima naslov, kako bi glasio?'],
    ['What is something you learned about yourself this week?', 'Šta si ove sedmice naučio/la o sebi?'],
    ['What would you like to let go of before tomorrow?', 'Šta bi želio/la pustiti prije sutrašnjeg dana?'],
  ],
  anxiety: [
    ['What is worrying you right now? What part of it is in your control?', 'Šta te trenutno brine? Koji dio toga je pod tvojom kontrolom?'],
    ['Write down the worst case, the best case and the most likely case.', 'Zapiši najgori, najbolji i najvjerovatniji ishod.'],
    ['What would you tell a friend who felt the way you feel right now?', 'Šta bi rekao/la prijatelju koji se osjeća kao ti sada?'],
    ['List what you can see, hear and feel around you at this moment.', 'Nabroji šta u ovom trenutku vidiš, čuješ i osjećaš oko sebe.'],
  ],
  growth: [
    ['What challenge are you facing, and how might you approach it differently?', 'S kojim izazovom se suočavaš i kako bi mu mogao/la pristupiti drugačije?'],
    ['What is one small step you can take tomorrow toward something you care about?', 'Koji mali korak sutra možeš napraviti prema nečemu što ti je važno?'],
    ['Describe a time you got through something hard. What helped?', 'Opiši kada si prebrodio/la nešto teško. Šta ti je pomoglo?'],
    ['Which habit would make next week feel lighter?', 'Koja navika bi ti olakšala narednu sedmicu?'],
  ],
  self_compassion: [
    ['Write yourself a short, kind note as if from a close friend.', 'Napiši sebi kratku, lijepu poruku kao da je od bliskog prijatelja.'],
    ['What is one thing you did well today, even if no one noticed?', 'Šta si danas uradio/la dobro, čak i ako niko nije primijetio?'],
    ['Where were you too hard on yourself recently? How could you reframe it?', 'Gdje si u posljednje vrijeme bio/la prestrog/a prema sebi? Kako to možeš sagledati drugačije?'],
  ],
  relationships: [
    ['Write about a person who positively impacted your day.', 'Piši o osobi koja ti je danas uljepšala dan.'],
    ['Is there a conversation you have been avoiding? What would you want to say?', 'Postoji li razgovor koji izbjegavaš? Šta bi želio/la reći?'],
    ['When did you last feel truly connected to someone? What made it feel that way?', 'Kada si se posljednji put osjećao/la zaista povezano s nekim? Zbog čega?'],
  ],
}

export const THERAPISTS = [
  { name: 'Dr. Lejla Kovač', title: 'Clinical Psychologist', specialty: 'Anxiety & Depression', location: 'Sarajevo', languages: ['Bosnian', 'English'], modes: ['in-person', 'online'], rating: 4.9, review_count: 132, price: 60, insurance: ['Public (ZZO)', 'Private'], bio: 'CBT-focused therapist helping adults manage anxiety, low mood and burnout.', accepting: true },
  { name: 'Amar Hodžić, MA', title: 'Psychotherapist', specialty: 'Stress & Burnout', location: 'Sarajevo', languages: ['Bosnian', 'English', 'German'], modes: ['in-person', 'online'], rating: 4.8, review_count: 87, price: 50, insurance: ['Private'], bio: 'Works with students and young professionals on stress, perfectionism and work-life balance.', accepting: true },
  { name: 'Dr. Selma Begić', title: 'Psychiatrist', specialty: 'Mood Disorders', location: 'Mostar', languages: ['Bosnian', 'Croatian', 'English'], modes: ['in-person'], rating: 4.7, review_count: 64, price: 80, insurance: ['Public (ZZO)', 'Private'], bio: 'Combines medication management with talk therapy for long-term mood stability.', accepting: true },
  { name: 'Ivana Marić, MSc', title: 'Family & Couples Therapist', specialty: 'Couples Therapy', location: 'Zagreb', languages: ['Croatian', 'English'], modes: ['online'], rating: 4.8, review_count: 101, price: 70, insurance: ['Private'], bio: 'Emotionally focused therapy for couples and families navigating conflict or change.', accepting: true },
  { name: 'Dr. Sarah Johnson', title: 'Licensed Psychologist', specialty: 'Anxiety & Depression', location: 'San Francisco, CA', languages: ['English'], modes: ['in-person', 'online'], rating: 4.9, review_count: 127, price: 150, insurance: ['BlueCross BlueShield'], bio: 'Mindfulness-based approaches for anxiety, depression and life transitions.', accepting: true },
  { name: 'Dr. Michael Chen', title: 'Trauma Specialist', specialty: 'Trauma & PTSD', location: 'Seattle, WA', languages: ['English', 'Mandarin'], modes: ['in-person', 'online'], rating: 4.8, review_count: 96, price: 175, insurance: ['Aetna'], bio: 'EMDR-trained clinician supporting recovery from trauma and chronic stress.', accepting: false },
  { name: 'Dr. Emily Rodriguez', title: 'Marriage & Family Therapist', specialty: 'Couples Therapy', location: 'Los Angeles, CA', languages: ['English', 'Spanish'], modes: ['online'], rating: 4.7, review_count: 143, price: 200, insurance: ['Cigna'], bio: 'Helps couples rebuild trust and communicate with more care.', accepting: true },
  { name: 'Dr. James Wilson', title: 'Licensed Clinical Social Worker', specialty: 'Grief & Loss', location: 'New York, NY', languages: ['English'], modes: ['in-person', 'online'], rating: 4.9, review_count: 78, price: 180, insurance: ['UnitedHealth', 'Aetna'], bio: 'Gentle, structured support for grief, loss and major life changes.', accepting: true },
  { name: 'Nina Petrović, MA', title: 'Counselling Psychologist', specialty: 'Self-esteem & Identity', location: 'Belgrade', languages: ['Serbian', 'English'], modes: ['online'], rating: 4.6, review_count: 52, price: 45, insurance: ['Private'], bio: 'Supports young adults with self-worth, identity questions and social anxiety.', accepting: true },
  { name: 'Dr. Tarik Mujić', title: 'Clinical Psychologist', specialty: 'Trauma & PTSD', location: 'Sarajevo', languages: ['Bosnian', 'English'], modes: ['in-person'], rating: 4.8, review_count: 69, price: 65, insurance: ['Public (ZZO)'], bio: 'Trauma-informed therapy with a focus on safety, grounding and resilience.', accepting: true },
]
