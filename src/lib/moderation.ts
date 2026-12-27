import { isSuperAdminUser, logAdminAction } from "@/lib/admin";
import {
  ModerationConfig,
  type IModerationConfig,
} from "@/models/ModerationConfig";
import { User } from "@/models/User";

// Curated English, Hindi/Hinglish, and Indian profanity/slur stems (whole-word matched)
export const DEFAULT_BAD_WORDS = [
  // English
  "fuck",
  "fucker",
  "fucking",
  "motherfucker",
  "shit",
  "bullshit",
  "bitch",
  "bitches",
  "asshole",
  "bastard",
  "dick",
  "cock",
  "pussy",
  "whore",
  "slut",
  "cunt",
  "faggot",
  "retard",
  "nigger",
  "nigga",
  // Hindi / Hinglish / Indian
  "madarchod",
  "mc",
  "bhenchod",
  "behenchod",
  "bc",
  "bsdk",
  "bhosdike",
  "bhosdi",
  "chutiya",
  "chutiye",
  "chut",
  "lodu",
  "lauda",
  "lavda",
  "lund",
  "gandu",
  "gaand",
  "gand",
  "harami",
  "haramzada",
  "haramkhor",
  "kamina",
  "kamine",
  "kutta",
  "kutti",
  "kutiya",
  "randi",
  "randwa",
  "saala",
  "saali",
  "suar",
  "tatti",
  "ullu",
  "jhant",
  "jhatu",
  "chinal",
  "chodu",
  "chodna",
  "chutiyapa",
  "bakchod",
  "bakchodi",
  "maachod",
  "terimaaki",
  "teri maa",
  "bkl",
  "mkc",
  "pkmb",
  "chhakka",
  "hijra",
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeToken(token: string): string {
  return token
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/0/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z0-9]/g, "")
    .replace(/(.)\1{2,}/g, "$1$1");
}

let cachedModConfig: {
  value: Pick<
    IModerationConfig,
    "enabled" | "action" | "strikesBeforeTimeout" | "timeoutMinutes" | "customWords" | "allowedWords"
  >;
  expiresAt: number;
} | null = null;
const MOD_CONFIG_TTL_MS = 10_000;

export function invalidateModerationConfigCache(): void {
  cachedModConfig = null;
}

export async function getModerationConfig(): Promise<IModerationConfig> {
  let config = await ModerationConfig.findOne({ key: "default" });
  if (!config) {
    config = await ModerationConfig.create({
      key: "default",
      enabled: true,
      action: "censor",
      strikesBeforeTimeout: 2,
      timeoutMinutes: 10,
      customWords: [],
      allowedWords: [],
    });
  }
  return config;
}

async function getCachedModerationConfig() {
  if (cachedModConfig && cachedModConfig.expiresAt > Date.now()) {
    return cachedModConfig.value;
  }
  const doc = await getModerationConfig();
  const value = {
    enabled: Boolean(doc.enabled),
    action: doc.action === "block" ? ("block" as const) : ("censor" as const),
    strikesBeforeTimeout: Number(doc.strikesBeforeTimeout ?? 2),
    timeoutMinutes: Number(doc.timeoutMinutes ?? 10),
    customWords: [...(doc.customWords ?? [])],
    allowedWords: [...(doc.allowedWords ?? [])],
  };
  cachedModConfig = { value, expiresAt: Date.now() + MOD_CONFIG_TTL_MS };
  return value;
}

export function moderateText(
  text: string,
  config: Pick<
    IModerationConfig,
    "enabled" | "customWords" | "allowedWords"
  >
): { cleanText: string; matchedWords: string[]; hasViolation: boolean } {
  if (!config.enabled || !text) {
    return { cleanText: text, matchedWords: [], hasViolation: false };
  }

  const allowedSet = new Set(
    (config.allowedWords ?? []).map((w) => w.trim().toLowerCase()).filter(Boolean)
  );
  const badSet = new Set(
    [...DEFAULT_BAD_WORDS, ...(config.customWords ?? [])]
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w && !allowedSet.has(w))
  );

  const matched = new Set<string>();

  // 1. Phrase matching for multi-word bad terms
  let working = text;
  for (const phrase of badSet) {
    if (phrase.includes(" ")) {
      const re = new RegExp(`\\b${escapeRegex(phrase)}\\b`, "gi");
      if (re.test(working)) {
        matched.add(phrase);
        working = working.replace(re, (m) => "*".repeat(m.length));
      }
    }
  }

  // 2. Token-by-token check (handles leetspeak & obfuscation cleanly)
  const cleanText = working.replace(/\S+/g, (rawToken) => {
    const stripped = rawToken.replace(/^[^a-zA-Z0-9*@!$]+|[^a-zA-Z0-9*@!$]+$/g, "");
    if (!stripped) return rawToken;

    const lower = stripped.toLowerCase();
    if (allowedSet.has(lower)) return rawToken;

    const normalized = normalizeToken(stripped);
    if (badSet.has(lower) || (normalized && badSet.has(normalized))) {
      matched.add(lower);
      return rawToken.replace(/[a-zA-Z0-9*@!$]/g, "*");
    }
    return rawToken;
  });

  return {
    cleanText,
    matchedWords: Array.from(matched),
    hasViolation: matched.size > 0,
  };
}

export async function enforceModeration(params: {
  userId: string;
  userEmail: string;
  texts: string[];
  targetType: "post" | "comment" | "chat";
}): Promise<{
  allowed: boolean;
  status?: number;
  error?: string;
  censoredTexts: string[];
}> {
  const user = await User.findById(params.userId).select(
    "role isSuperAdmin isBanned timeoutUntil moderationStrikes"
  );
  if (!user) {
    return {
      allowed: false,
      status: 401,
      error: "User not found.",
      censoredTexts: params.texts,
    };
  }

  if (user.isBanned) {
    return {
      allowed: false,
      status: 403,
      error: "Your account has been suspended.",
      censoredTexts: params.texts,
    };
  }

  if (user.timeoutUntil && user.timeoutUntil > new Date()) {
    const remainingMins = Math.max(
      1,
      Math.ceil((user.timeoutUntil.getTime() - Date.now()) / 60000)
    );
    return {
      allowed: false,
      status: 403,
      error: `You are timed out for ${remainingMins} more minute(s) due to moderation rules.`,
      censoredTexts: params.texts,
    };
  }

  const config = await getCachedModerationConfig();
  if (!config.enabled) {
    return { allowed: true, censoredTexts: params.texts };
  }

  const results = params.texts.map((t) => moderateText(t, config));
  const anyViolation = results.some((r) => r.hasViolation);
  const allMatched = Array.from(
    new Set(results.flatMap((r) => r.matchedWords))
  );

  if (!anyViolation) {
    return { allowed: true, censoredTexts: params.texts };
  }

  if (
    isSuperAdminUser({
      email: params.userEmail,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
    })
  ) {
    return {
      allowed: true,
      censoredTexts:
        config.action === "censor"
          ? results.map((r) => r.cleanText)
          : params.texts,
    };
  }

  // Record strike and apply timeout if threshold reached
  const nextStrikes = (user.moderationStrikes ?? 0) + 1;
  let timedOutNow = false;

  if (nextStrikes >= config.strikesBeforeTimeout) {
    user.timeoutUntil = new Date(
      Date.now() + config.timeoutMinutes * 60 * 1000
    );
    user.moderationStrikes = 0;
    timedOutNow = true;
  } else {
    user.moderationStrikes = nextStrikes;
  }
  await user.save();

  await logAdminAction({
    actorId: params.userId,
    actorEmail: params.userEmail,
    action: timedOutNow ? "AUTO_TIMEOUT" : "WORD_FILTER_HIT",
    targetType: params.targetType,
    targetLabel: params.userEmail,
    details: `${config.action}: matched [${allMatched.slice(0, 5).join(", ")}]${
      timedOutNow ? ` | timed out ${config.timeoutMinutes}m` : ""
    }`,
  });

  if (config.action === "block") {
    return {
      allowed: false,
      status: 400,
      error: timedOutNow
        ? `Blocked due to inappropriate language. You have been timed out for ${config.timeoutMinutes} minute(s).`
        : "Your message contains inappropriate language and was blocked.",
      censoredTexts: params.texts,
    };
  }

  return {
    allowed: true,
    censoredTexts: results.map((r) => r.cleanText),
  };
}
