import { DEFAULT_COMMUNITIES } from "@/lib/seed";
import type { ChatMessageDTO, CommentDTO, CommunityDTO, PostDTO } from "@/types/portal";

export const PREVIEW_COMMUNITIES: CommunityDTO[] = DEFAULT_COMMUNITIES.map(
  (c, idx) => ({
    _id: `preview-comm-${idx}`,
    slug: c.slug,
    name: c.name,
    description: c.description,
    type: c.type,
    icon: c.icon,
    flairs: c.flairs,
    memberCount: 42 + ((idx * 17) % 180),
    isPrivate: false,
    joined: idx === 0 || idx === 2 || idx === 5 || idx === 11,
  })
);

export const PREVIEW_POSTS: PostDTO[] = [
  {
    _id: "preview-post-1",
    title: "Built an AI-powered Timetable & Lab Attendance Tracker for JMIT",
    content:
      "Hey everyone, I put together a fast Next.js + MongoDB web app that syncs section timetables, tracks minimum 75% attendance thresholds per subject, and sends reminders before lab submissions.\n\nLooking for beta testers from CSE and IT 2nd/3rd year before we open-source the repo for the Coding & Dev society.",
    flair: "Web & App",
    mediaUrl: "https://github.com/jmit-commons/attendance-tracker",
    score: 48,
    commentsCount: 3,
    isPinned: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    userVote: 0,
    author: {
      _id: "u1",
      name: "Aarav Mehta",
      department: "CSE",
      batchYear: "2027",
      role: "student",
    },
    community: {
      _id: "preview-comm-2",
      slug: "project-showcase",
      name: "Project Showcase",
      icon: "SHW",
      type: "college",
    },
  },
  {
    _id: "preview-post-2",
    title: "Compiler Design & OS Mid-Sem Handwritten Notes (Unit 1 to 3)",
    content:
      "Compiled clean scanned PDFs covering lexical analysis, LL(1) parsing tables, CPU scheduling, and deadlock avoidance with solved previous year questions from 2023 and 2024.\n\nDrop a comment if you need the lab viva questions as well.",
    flair: "Notes",
    mediaUrl: null,
    score: 36,
    commentsCount: 2,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    userVote: 0,
    author: {
      _id: "u2",
      name: "Priya Nair",
      department: "CSE",
      batchYear: "2026",
      role: "student",
    },
    community: {
      _id: "preview-comm-5",
      slug: "cse",
      name: "Computer Science",
      icon: "CSE",
      type: "department",
    },
  },
  {
    _id: "preview-post-3",
    title: "Off-Campus SDE Intern Interview Breakdown & DSA Checklist",
    content:
      "Just wrapped up my summer internship offer. The rounds focused heavily on sliding window, trees/graphs, REST API design, and explaining real projects instead of boilerplate clones.\n\nHappy to review resumes for Batch 2027 in this thread.",
    flair: "Experience",
    mediaUrl: null,
    score: 64,
    commentsCount: 1,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
    userVote: 0,
    author: {
      _id: "u3",
      name: "Rohan Verma",
      department: "IT",
      batchYear: "2026",
      role: "student",
    },
    community: {
      _id: "preview-comm-3",
      slug: "placements",
      name: "Placements & Internships",
      icon: "PLC",
      type: "college",
    },
  },
  {
    _id: "preview-post-4",
    title: "ESP32 Autonomous Rover Workshop this Saturday at Robotics Lab",
    content:
      "We are hosting a hands-on build session covering motor drivers, ultrasonic obstacle avoidance, and PID tuning. Open to all branches and Batch 2028/2029 freshers.",
    flair: "Competition",
    mediaUrl: null,
    score: 29,
    commentsCount: 0,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    userVote: 0,
    author: {
      _id: "u4",
      name: "Kabir Gill",
      department: "ECE",
      batchYear: "2027",
      role: "student",
    },
    community: {
      _id: "preview-comm-15",
      slug: "robotics-club",
      name: "Robotics & IoT",
      icon: "BOT",
      type: "club",
    },
  },
];

export const PREVIEW_COMMENTS: Record<string, CommentDTO[]> = {
  "preview-post-1": [
    {
      _id: "pc-1",
      postId: "preview-post-1",
      parentId: null,
      content:
        "Clean UI! Does it support importing the official PDF timetable directly or manual slot entry?",
      score: 11,
      createdAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
      userVote: 0,
      author: {
        _id: "u5",
        name: "Simran Kaur",
        department: "IT",
        batchYear: "2027",
      },
    },
    {
      _id: "pc-2",
      postId: "preview-post-1",
      parentId: "pc-1",
      content:
        "Supports JSON presets per section right now, and we are adding CSV/PDF parsing this weekend.",
      score: 8,
      createdAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
      userVote: 0,
      author: {
        _id: "u1",
        name: "Aarav Mehta",
        department: "CSE",
        batchYear: "2027",
      },
    },
    {
      _id: "pc-3",
      postId: "preview-post-1",
      parentId: null,
      content: "Count me in for testing with CSE Section B.",
      score: 5,
      createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
      userVote: 0,
      author: {
        _id: "u6",
        name: "Devansh Sharma",
        department: "CSE",
        batchYear: "2028",
      },
    },
  ],
};

export const PREVIEW_CHAT: ChatMessageDTO[] = [
  {
    _id: "cm-1",
    content: "Anyone heading to the Coding & Dev sprint after 4 PM?",
    createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    author: {
      _id: "u1",
      name: "Aarav Mehta",
      department: "CSE",
      batchYear: "2027",
    },
  },
  {
    _id: "cm-2",
    content: "Yes, bringing the ESP32 test rig and extra jumpers too.",
    createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    author: {
      _id: "u4",
      name: "Kabir Gill",
      department: "ECE",
      batchYear: "2027",
    },
  },
];
