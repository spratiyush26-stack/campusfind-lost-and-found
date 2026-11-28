using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;

namespace CampusTrace
{
    public class MatchResult
    {
        public string matchId;
        public ItemRecord lostItem;
        public ItemRecord foundItem;
        public int score;
        public string confidence;
        public List<string> matchedKeywords;
        public List<string> reasons;
    }

    public class ClaimEvaluation
    {
        public int score;
        public string verdict;
    }

    public static class MatchingEngine
    {
        private static readonly HashSet<string> StopWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "the", "and", "for", "with", "near", "from", "that", "this", "have", "has",
            "was", "were", "are", "been", "left", "lost", "found", "item", "inside",
            "around", "floor", "room", "desk", "campus", "college", "student", "into",
            "outside", "between", "after", "before", "small", "large", "very"
        };

        private static readonly Dictionary<string, string> Synonyms = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { "earbuds", "headphones" },
            { "airpods", "headphones" },
            { "headset", "headphones" },
            { "earphones", "headphones" },
            { "badge", "id" },
            { "card", "id" },
            { "icard", "id" },
            { "navy", "blue" },
            { "teal", "blue" },
            { "charcoal", "black" },
            { "adapter", "charger" },
            { "brick", "charger" },
            { "wire", "cable" },
            { "cord", "cable" },
            { "flask", "bottle" },
            { "thermos", "bottle" },
            { "purse", "wallet" },
            { "backpack", "bag" },
            { "rucksack", "bag" },
            { "macbook", "apple" }
        };

        public static HashSet<string> ExtractTokens(string text)
        {
            HashSet<string> tokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrEmpty(text))
            {
                return tokens;
            }

            string cleaned = Regex.Replace(text.ToLowerInvariant(), @"[^a-z0-9\s\-]", " ");
            string[] parts = cleaned.Split(new char[] { ' ', '\t', '\r', '\n', '-' }, StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < parts.Length; i++)
            {
                string w = parts[i].Trim();
                if (w.Length < 2 || StopWords.Contains(w))
                {
                    continue;
                }
                if (w.Length > 4 && w.EndsWith("s") && !w.EndsWith("ss"))
                {
                    w = w.Substring(0, w.Length - 1);
                }
                if (Synonyms.ContainsKey(w))
                {
                    tokens.Add(Synonyms[w]);
                }
                tokens.Add(w);
            }
            return tokens;
        }

        private static Dictionary<string, ZoneRecord> BuildZoneMap(List<ZoneRecord> zones)
        {
            Dictionary<string, ZoneRecord> map = new Dictionary<string, ZoneRecord>(StringComparer.OrdinalIgnoreCase);
            if (zones == null) return map;
            for (int i = 0; i < zones.Count; i++)
            {
                map[zones[i].id] = zones[i];
            }
            return map;
        }

        private static double ParseDateDays(string dateStr)
        {
            DateTime dt;
            if (DateTime.TryParse(dateStr, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out dt))
            {
                return (dt - new DateTime(2026, 1, 1)).TotalDays;
            }
            return 0;
        }

        public static List<MatchResult> ComputeMatches(DatabaseState db, string focusItemId)
        {
            List<MatchResult> results = new List<MatchResult>();
            Dictionary<string, ZoneRecord> zoneMap = BuildZoneMap(db.zones);

            List<ItemRecord> lostItems = new List<ItemRecord>();
            List<ItemRecord> foundItems = new List<ItemRecord>();

            for (int i = 0; i < db.items.Count; i++)
            {
                ItemRecord it = db.items[i];
                if (string.Equals(it.status, "returned", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                if (string.Equals(it.type, "lost", StringComparison.OrdinalIgnoreCase))
                {
                    lostItems.Add(it);
                }
                else if (string.Equals(it.type, "found", StringComparison.OrdinalIgnoreCase))
                {
                    foundItems.Add(it);
                }
            }

            for (int i = 0; i < lostItems.Count; i++)
            {
                ItemRecord lost = lostItems[i];
                for (int j = 0; j < foundItems.Count; j++)
                {
                    ItemRecord found = foundItems[j];
                    if (!string.IsNullOrEmpty(focusItemId) &&
                        !string.Equals(lost.id, focusItemId, StringComparison.OrdinalIgnoreCase) &&
                        !string.Equals(found.id, focusItemId, StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    int score = 0;
                    List<string> reasons = new List<string>();

                    // 1. Category alignment (up to 35 pts)
                    if (string.Equals(lost.category, found.category, StringComparison.OrdinalIgnoreCase))
                    {
                        score += 35;
                        reasons.Add("Category match: " + lost.category + " (+35%)");
                    }

                    // 2. Keyword & tag overlap (up to 35 pts)
                    string lostText = (lost.title ?? "") + " " + (lost.description ?? "") + " " + string.Join(" ", (lost.tags ?? new List<string>()).ToArray());
                    string foundText = (found.title ?? "") + " " + (found.description ?? "") + " " + string.Join(" ", (found.tags ?? new List<string>()).ToArray());

                    HashSet<string> lostTokens = ExtractTokens(lostText);
                    HashSet<string> foundTokens = ExtractTokens(foundText);

                    List<string> shared = new List<string>();
                    foreach (string tok in lostTokens)
                    {
                        if (foundTokens.Contains(tok))
                        {
                            shared.Add(tok);
                        }
                    }

                    if (shared.Count > 0)
                    {
                        int unionCount = lostTokens.Count + foundTokens.Count - shared.Count;
                        double jaccard = unionCount > 0 ? (double)shared.Count / unionCount : 0;
                        int kwScore = (int)Math.Min(35, Math.Round(shared.Count * 7 + jaccard * 20));
                        score += kwScore;
                        reasons.Add("Shared keywords: " + string.Join(", ", shared.GetRange(0, Math.Min(4, shared.Count)).ToArray()) + " (+" + kwScore + "%)");
                    }

                    // 3. Campus zone & map proximity (up to 20 pts)
                    if (string.Equals(lost.zoneId, found.zoneId, StringComparison.OrdinalIgnoreCase))
                    {
                        score += 20;
                        string zName = zoneMap.ContainsKey(lost.zoneId) ? zoneMap[lost.zoneId].name : lost.zoneId;
                        reasons.Add("Same campus zone: " + zName + " (+20%)");
                    }
                    else
                    {
                        bool adjacent = false;
                        if (zoneMap.ContainsKey(lost.zoneId) && zoneMap[lost.zoneId].adjacentIds != null)
                        {
                            adjacent = zoneMap[lost.zoneId].adjacentIds.Contains(found.zoneId);
                        }

                        double dx = lost.mapX - found.mapX;
                        double dy = lost.mapY - found.mapY;
                        double dist = Math.Sqrt(dx * dx + dy * dy);

                        if (adjacent || dist < 240)
                        {
                            score += 14;
                            string lName = zoneMap.ContainsKey(lost.zoneId) ? zoneMap[lost.zoneId].shortName : lost.zoneId;
                            string fName = zoneMap.ContainsKey(found.zoneId) ? zoneMap[found.zoneId].shortName : found.zoneId;
                            reasons.Add("Adjacent zones (" + lName + " / " + fName + ") (+14%)");
                        }
                        else if (dist < 380)
                        {
                            score += 6;
                            reasons.Add("Nearby campus coordinates (+6%)");
                        }
                    }

                    // 4. Date proximity (up to 10 pts)
                    double dayDiff = Math.Abs(ParseDateDays(lost.dateReported) - ParseDateDays(found.dateReported));
                    if (dayDiff <= 1.1)
                    {
                        score += 10;
                        reasons.Add("Reported within 24 hours (+10%)");
                    }
                    else if (dayDiff <= 3.1)
                    {
                        score += 6;
                        reasons.Add("Reported within 3 days (+6%)");
                    }

                    if (score >= 35)
                    {
                        if (score > 99) score = 99;
                        string tier = score >= 75 ? "Strong Match" : (score >= 55 ? "Good Match" : "Possible Match");
                        results.Add(new MatchResult
                        {
                            matchId = lost.id + "__" + found.id,
                            lostItem = lost,
                            foundItem = found,
                            score = score,
                            confidence = tier,
                            matchedKeywords = shared,
                            reasons = reasons
                        });
                    }
                }
            }

            results.Sort(delegate(MatchResult a, MatchResult b)
            {
                return b.score.CompareTo(a.score);
            });

            return results;
        }

        public static ClaimEvaluation EvaluateClaimAnswer(string expectedAnswer, string providedAnswer)
        {
            ClaimEvaluation eval = new ClaimEvaluation();
            if (string.IsNullOrEmpty(expectedAnswer) || string.IsNullOrEmpty(expectedAnswer.Trim()))
            {
                eval.score = 70;
                eval.verdict = "Manual Proof Review";
                return eval;
            }
            if (string.IsNullOrEmpty(providedAnswer) || string.IsNullOrEmpty(providedAnswer.Trim()))
            {
                eval.score = 0;
                eval.verdict = "Needs Review";
                return eval;
            }

            string expNorm = Regex.Replace(expectedAnswer.ToLowerInvariant().Trim(), @"[^a-z0-9\s]", "");
            string provNorm = Regex.Replace(providedAnswer.ToLowerInvariant().Trim(), @"[^a-z0-9\s]", "");

            if (expNorm == provNorm || provNorm.Contains(expNorm))
            {
                eval.score = 96;
                eval.verdict = "Verified Match";
                return eval;
            }

            HashSet<string> expTokens = ExtractTokens(expectedAnswer);
            HashSet<string> provTokens = ExtractTokens(providedAnswer);

            if (expTokens.Count == 0)
            {
                eval.score = expNorm.Length > 0 && provNorm.Contains(expNorm) ? 95 : 40;
                eval.verdict = eval.score >= 75 ? "Verified Match" : "Needs Review";
                return eval;
            }

            int hits = 0;
            foreach (string t in expTokens)
            {
                if (provTokens.Contains(t) || provNorm.Contains(t))
                {
                    hits++;
                }
            }

            double ratio = (double)hits / expTokens.Count;
            int score = (int)Math.Round(ratio * 92);
            if (score > 96) score = 96;

            eval.score = score;
            if (score >= 70)
            {
                eval.verdict = "Verified Match";
            }
            else if (score >= 40)
            {
                eval.verdict = "Partial Match";
            }
            else
            {
                eval.verdict = "Needs Review";
            }
            return eval;
        }
    }
}
