const TAG_PALETTE = [
  "border-transparent bg-[#b85d3b] text-white", // Terracotta
  "border-transparent bg-[#5c8a73] text-white", // Sage
  "border-transparent bg-[#c48727] text-white", // Warm Ochre
  "border-transparent bg-[#a84448] text-white", // Brick Rose
  "border-transparent bg-[#6f7d3c] text-white", // Warm Olive
  "border-transparent bg-[#7a4962] text-white", // Fig Plum
  "border-transparent bg-[#c2692e] text-white", // Burnt Rust
  "border-transparent bg-[#6e5340] text-white", // Warm Umber
] as const;

const KNOWN_TAG_COLORS: Record<string, string> = {
  "web & app": "border-transparent bg-[#5c8a73] text-white",
  "ai & ml": "border-transparent bg-[#7a4962] text-white",
  hardware: "border-transparent bg-[#c2692e] text-white",
  "open source": "border-transparent bg-[#6f7d3c] text-white",
  notes: "border-transparent bg-[#b85d3b] text-white",
  syllabus: "border-transparent bg-[#b85d3b] text-white",
  experience: "border-transparent bg-[#c48727] text-white",
  opportunity: "border-transparent bg-[#5c8a73] text-white",
  competition: "border-transparent bg-[#a84448] text-white",
  hackathon: "border-transparent bg-[#a84448] text-white",
  doubt: "border-transparent bg-[#9e4747] text-white",
  question: "border-transparent bg-[#9e4747] text-white",
  notice: "border-transparent bg-[#8c3434] text-white",
  event: "border-transparent bg-[#7a4962] text-white",
  discussion: "border-transparent bg-[#6e5340] text-white",
  project: "border-transparent bg-[#6f7d3c] text-white",
  "major project": "border-transparent bg-[#6f7d3c] text-white",
};

export function getTagStyle(tag: string): string {
  const key = tag.trim().toLowerCase();
  if (KNOWN_TAG_COLORS[key]) {
    return KNOWN_TAG_COLORS[key];
  }

  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }

  return TAG_PALETTE[hash % TAG_PALETTE.length];
}
