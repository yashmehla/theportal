import { Community, type CommunityType } from "@/models/Community";

export interface SeedCommunity {
  slug: string;
  name: string;
  description: string;
  type: CommunityType;
  icon: string;
  flairs: string[];
}

export const DEFAULT_COMMUNITIES: SeedCommunity[] = [
  // College-Wide
  {
    slug: "general",
    name: "General",
    description: "Open campus-wide discussions, ideas, and everything JMIT.",
    type: "college",
    icon: "GEN",
    flairs: ["Discussion", "Question", "Advice", "Opinion"],
  },
  {
    slug: "announcements",
    name: "Announcements",
    description: "Official campus notices, hackathons, fests, and deadlines.",
    type: "college",
    icon: "ANN",
    flairs: ["Notice", "Event", "Exam", "Update"],
  },
  {
    slug: "project-showcase",
    name: "Project Showcase",
    description: "Show what you built: web apps, hardware, designs, and repos.",
    type: "college",
    icon: "SHW",
    flairs: ["Web & App", "AI & ML", "Hardware", "Open Source", "Feedback"],
  },
  {
    slug: "placements",
    name: "Placements & Internships",
    description: "Interview experiences, referrals, resume reviews, and prep.",
    type: "college",
    icon: "PLC",
    flairs: ["Experience", "Opportunity", "Resume", "Prep"],
  },
  {
    slug: "off-topic",
    name: "Campus Lounge",
    description: "Lighthearted campus stories, hostel life, and everyday banter.",
    type: "college",
    icon: "LNG",
    flairs: ["Story", "Hostel", "Canteen", "Exams"],
  },

  // Departments
  {
    slug: "cse",
    name: "Computer Science",
    description: "CSE coursework, notes, lab help, projects, and technical doubts.",
    type: "department",
    icon: "CSE",
    flairs: ["Notes", "Doubt", "Lab", "Project", "Syllabus"],
  },
  {
    slug: "it",
    name: "Information Tech",
    description: "IT department resources, coursework, and peer collaboration.",
    type: "department",
    icon: "IT",
    flairs: ["Notes", "Doubt", "Project", "Resource"],
  },
  {
    slug: "ece",
    name: "Electronics & Comm",
    description: "Embedded systems, VLSI, circuits, labs, and hardware builds.",
    type: "department",
    icon: "ECE",
    flairs: ["Notes", "Doubt", "Hardware", "Lab"],
  },
  {
    slug: "me",
    name: "Mechanical",
    description: "CAD modeling, workshops, core engineering projects, and notes.",
    type: "department",
    icon: "ME",
    flairs: ["Notes", "CAD & Design", "Workshop", "Doubt"],
  },
  {
    slug: "ce",
    name: "Civil",
    description: "Structures, surveying, GATE preparation, and field notes.",
    type: "department",
    icon: "CE",
    flairs: ["Notes", "Field", "GATE", "Doubt"],
  },

  // Cohorts / Years
  {
    slug: "batch-2026",
    name: "Batch 2026",
    description: "Final-year cohort: major projects, placements, and graduation.",
    type: "year",
    icon: "26",
    flairs: ["Placements", "Major Project", "Meetup", "General"],
  },
  {
    slug: "batch-2027",
    name: "Batch 2027",
    description: "Third-year cohort: internships, minor projects, and skill prep.",
    type: "year",
    icon: "27",
    flairs: ["Internship", "Notes", "Project", "General"],
  },
  {
    slug: "batch-2028",
    name: "Batch 2028",
    description: "Second-year cohort: core subjects, societies, and hackathons.",
    type: "year",
    icon: "28",
    flairs: ["Notes", "Hackathon", "Doubt", "General"],
  },
  {
    slug: "batch-2029",
    name: "Batch 2029",
    description: "First-year cohort: campus orientation, courses, and hostel life.",
    type: "year",
    icon: "29",
    flairs: ["Campus Help", "Notes", "Intro", "General"],
  },

  // Societies & Clubs
  {
    slug: "coding-club",
    name: "Coding & Dev",
    description: "Competitive programming, web/mobile dev, open source, and sprints.",
    type: "club",
    icon: "DEV",
    flairs: ["CP", "Web Dev", "Hackathon", "Session"],
  },
  {
    slug: "robotics-club",
    name: "Robotics & IoT",
    description: "Autonomous bots, drones, ESP32 builds, and tech fest prep.",
    type: "club",
    icon: "BOT",
    flairs: ["Build", "Parts", "Competition", "Help"],
  },
  {
    slug: "cultural-club",
    name: "Cultural & Media",
    description: "Music, photography, drama, design, and campus fest teams.",
    type: "club",
    icon: "ART",
    flairs: ["Audition", "Showcase", "Event", "Media"],
  },
];

let seeded = false;

export async function ensureSeededCommunities(): Promise<void> {
  if (seeded) return;
  const count = await Community.countDocuments();
  if (count === 0) {
    await Community.insertMany(DEFAULT_COMMUNITIES, { ordered: false }).catch(
      () => {
        // Ignore duplicate key races on cold start
      }
    );
  }
  seeded = true;
}
