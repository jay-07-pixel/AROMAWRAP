import { createHash } from "node:crypto";
import { prisma } from "../lib/prisma.js";

const SPELLING_FIXES: Array<[RegExp, string]> = [
  [/\baddresss+\b/gi, "address"],
  [/\badress(es)?\b/gi, "address$1"],
  [/\baddres\b/gi, "address"],
  [/\bcomfirming\b/gi, "confirming"],
  [/\bcomfirm\b/gi, "confirm"],
  [/\bpackging\b/gi, "packaging"],
  [/\brecieved\b/gi, "received"],
  [/\bseperate\b/gi, "separate"],
  [/\bavailabe\b/gi, "available"],
  [/\bpendng\b/gi, "pending"],
  [/\bstok\b/gi, "stock"],
];

/** Collapse "addresss" → "address" without touching correct doubles like "waiting". */
function collapseTripleLetters(value: string): string {
  return value.replace(/([A-Za-z])\1{2,}/g, "$1$1");
}

export function correctPendingReason(reason: string): string {
  let next = reason.trim().replace(/\s+/g, " ");
  next = collapseTripleLetters(next);
  for (const [pattern, replacement] of SPELLING_FIXES) {
    next = next.replace(pattern, replacement);
  }
  return next;
}

export function pendingReasonKey(reason: string): string {
  return createHash("sha256")
    .update(correctPendingReason(reason).toLowerCase())
    .digest("hex");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function isNearDuplicate(a: string, b: string): boolean {
  const left = correctPendingReason(a).toLowerCase();
  const right = correctPendingReason(b).toLowerCase();
  if (left === right) return true;
  const maxLen = Math.max(left.length, right.length);
  if (maxLen < 6) return false;
  const distance = levenshtein(left, right);
  return distance <= 2 || distance / maxLen <= 0.15;
}

type SuggestionRow = {
  id: string;
  reason: string;
  reasonKey: string;
  usageCount: number;
  lastUsedAt: Date;
};

function pickCanonical(rows: SuggestionRow[]): SuggestionRow {
  return [...rows].sort((a, b) => {
    const aCorrect = correctPendingReason(a.reason);
    const bCorrect = correctPendingReason(b.reason);
    const aFixed = aCorrect.toLowerCase() !== a.reason.trim().toLowerCase() ? 1 : 0;
    const bFixed = bCorrect.toLowerCase() !== b.reason.trim().toLowerCase() ? 1 : 0;
    if (aFixed !== bFixed) return aFixed - bFixed;
    if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
    if (aCorrect.length !== bCorrect.length) return aCorrect.length - bCorrect.length;
    return b.lastUsedAt.getTime() - a.lastUsedAt.getTime();
  })[0];
}

async function mergeSimilarPendingReasons(): Promise<void> {
  const all = await prisma.pendingReasonSuggestion.findMany();
  if (all.length < 2) {
    for (const row of all) {
      const corrected = correctPendingReason(row.reason);
      const nextKey = pendingReasonKey(corrected);
      if (corrected !== row.reason || nextKey !== row.reasonKey) {
        await prisma.pendingReasonSuggestion.update({
          where: { id: row.id },
          data: { reason: corrected, reasonKey: nextKey },
        });
      }
    }
    return;
  }

  const used = new Set<string>();
  for (const row of all) {
    if (used.has(row.id)) continue;
    const cluster = all.filter(
      (other) => !used.has(other.id) && isNearDuplicate(row.reason, other.reason)
    );
    for (const member of cluster) used.add(member.id);
    if (cluster.length === 1) {
      const only = cluster[0];
      const corrected = correctPendingReason(only.reason);
      const nextKey = pendingReasonKey(corrected);
      if (corrected !== only.reason || nextKey !== only.reasonKey) {
        await prisma.pendingReasonSuggestion.update({
          where: { id: only.id },
          data: { reason: corrected, reasonKey: nextKey },
        });
      }
      continue;
    }

    const winner = pickCanonical(cluster);
    const canonicalReason = correctPendingReason(winner.reason);
    const canonicalKey = pendingReasonKey(canonicalReason);
    const totalUsage = cluster.reduce((sum, item) => sum + item.usageCount, 0);
    const latest = cluster.reduce(
      (max, item) => (item.lastUsedAt > max ? item.lastUsedAt : max),
      winner.lastUsedAt
    );
    const losers = cluster.filter((item) => item.id !== winner.id);

    await prisma.$transaction(async (tx) => {
      if (losers.length > 0) {
        await tx.pendingReasonSuggestion.deleteMany({
          where: { id: { in: losers.map((item) => item.id) } },
        });
      }
      await tx.pendingReasonSuggestion.update({
        where: { id: winner.id },
        data: {
          reason: canonicalReason,
          reasonKey: canonicalKey,
          usageCount: totalUsage,
          lastUsedAt: latest,
        },
      });
    });
  }
}

let mergeInFlight: Promise<void> | null = null;

async function ensureSuggestionsMerged(): Promise<void> {
  if (!mergeInFlight) {
    mergeInFlight = mergeSimilarPendingReasons().finally(() => {
      mergeInFlight = null;
    });
  }
  await mergeInFlight;
}

/** Remember a pending reason so staff can reuse it next time. */
export async function rememberPendingReason(reason: string): Promise<void> {
  const trimmed = correctPendingReason(reason);
  if (!trimmed) return;

  await ensureSuggestionsMerged();

  const existing = await prisma.pendingReasonSuggestion.findMany();
  const match = existing.find((row) => isNearDuplicate(row.reason, trimmed));
  const now = new Date();

  if (match) {
    const canonical = correctPendingReason(match.reason);
    await prisma.pendingReasonSuggestion.update({
      where: { id: match.id },
      data: {
        reason: canonical,
        reasonKey: pendingReasonKey(canonical),
        usageCount: { increment: 1 },
        lastUsedAt: now,
      },
    });
    return;
  }

  const reasonKey = pendingReasonKey(trimmed);
  await prisma.pendingReasonSuggestion.upsert({
    where: { reasonKey },
    create: {
      reason: trimmed,
      reasonKey,
      usageCount: 1,
      lastUsedAt: now,
    },
    update: {
      reason: trimmed,
      usageCount: { increment: 1 },
      lastUsedAt: now,
    },
  });
}

export async function listPendingReasonSuggestions(limit = 12) {
  await ensureSuggestionsMerged();

  const rows = await prisma.pendingReasonSuggestion.findMany({
    orderBy: [{ usageCount: "desc" }, { lastUsedAt: "desc" }],
    take: limit * 3,
    select: {
      id: true,
      reason: true,
      usageCount: true,
      lastUsedAt: true,
    },
  });

  const unique: typeof rows = [];
  for (const row of rows) {
    const already = unique.some((kept) => isNearDuplicate(kept.reason, row.reason));
    if (!already) {
      unique.push({ ...row, reason: correctPendingReason(row.reason) });
    }
    if (unique.length >= limit) break;
  }
  return unique;
}
