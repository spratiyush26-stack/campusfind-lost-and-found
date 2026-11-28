/**
 * CampusFind - Smart Auto-Matching Engine & Verification Scorer
 */
(function (global) {
  'use strict';

  const STOPWORDS = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'near', 'inside',
    'left', 'found', 'lost', 'item', 'items', 'campus', 'room', 'floor',
    'has', 'have', 'was', 'were', 'are', 'been', 'into', 'onto', 'beside',
    'small', 'large', 'dark', 'light', 'color', 'very', 'just', 'after'
  ]);

  function tokenize(text) {
    if (!text) return [];
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s.-]/g, ' ')
      .split(/\s+/)
      .map(function (t) { return t.replace(/^\.+|\.+$/g, ''); })
      .filter(function (t) { return t.length >= 2 && !STOPWORDS.has(t); });
  }

  function itemTokens(item) {
    const raw = [
      item.title || '',
      item.description || '',
      Array.isArray(item.tags) ? item.tags.join(' ') : ''
    ].join(' ');
    return Array.from(new Set(tokenize(raw)));
  }

  function scorePair(itemA, itemB) {
    if (!itemA || !itemB || itemA.id === itemB.id) return null;
    if (itemA.type === itemB.type) return null;
    if (itemA.status === 'returned' || itemB.status === 'returned') return null;

    let score = 0;
    const reasons = [];

    // 1. Category Match (35 pts)
    if (itemA.category === itemB.category) {
      score += 35;
      reasons.push('Same category');
    }

    // 2. Keyword / Token Overlap (up to 40 pts)
    const tokensA = itemTokens(itemA);
    const tokensB = itemTokens(itemB);
    const matchedKeywords = [];

    tokensA.forEach(function (ta) {
      const hit = tokensB.some(function (tb) {
        return ta === tb || (ta.length >= 4 && tb.length >= 4 && (ta.indexOf(tb) !== -1 || tb.indexOf(ta) !== -1));
      });
      if (hit && matchedKeywords.indexOf(ta) === -1) {
        matchedKeywords.push(ta);
      }
    });

    if (matchedKeywords.length > 0) {
      const unionSize = new Set(tokensA.concat(tokensB)).size || 1;
      const jaccard = matchedKeywords.length / unionSize;
      const countBonus = Math.min(matchedKeywords.length * 8, 28);
      const kwScore = Math.min(40, Math.round(countBonus + jaccard * 28));
      score += kwScore;
      reasons.push(matchedKeywords.length + ' shared keyword' + (matchedKeywords.length > 1 ? 's' : ''));
    }

    // 3. Location Proximity (up to 15 pts)
    const zoneA = global.CampusFindData.getZone(itemA.zoneId);
    if (itemA.zoneId === itemB.zoneId) {
      score += 15;
      reasons.push('Same zone (' + zoneA.shortName + ')');
    } else if (zoneA && Array.isArray(zoneA.adjacent) && zoneA.adjacent.indexOf(itemB.zoneId) !== -1) {
      score += 8;
      reasons.push('Adjacent campus zone');
    }

    // 4. Date Proximity (up to 10 pts)
    if (itemA.date && itemB.date) {
      const tA = new Date(itemA.date).getTime();
      const tB = new Date(itemB.date).getTime();
      const diffDays = Math.abs(tA - tB) / 86400000;
      if (diffDays <= 1) {
        score += 10;
        reasons.push('Same / next day');
      } else if (diffDays <= 4) {
        score += 6;
        reasons.push('Within 4 days');
      } else if (diffDays <= 7) {
        score += 3;
      }
    }

    return {
      score: Math.min(99, score),
      reasons: reasons,
      matchedKeywords: matchedKeywords.slice(0, 6),
      candidate: itemB
    };
  }

  function findMatchesForItem(targetItem, allItems, minScore) {
    const threshold = typeof minScore === 'number' ? minScore : 45;
    return allItems
      .map(function (other) { return scorePair(targetItem, other); })
      .filter(function (res) { return res && res.score >= threshold; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function findAllMatchPairs(allItems, minScore) {
    const threshold = typeof minScore === 'number' ? minScore : 50;
    const lostItems = allItems.filter(function (i) { return i.type === 'lost' && i.status !== 'returned'; });
    const foundItems = allItems.filter(function (i) { return i.type === 'found' && i.status !== 'returned'; });
    const pairs = [];

    lostItems.forEach(function (lost) {
      foundItems.forEach(function (found) {
        const res = scorePair(lost, found);
        if (res && res.score >= threshold) {
          pairs.push({
            id: lost.id + '__' + found.id,
            lost: lost,
            found: found,
            score: res.score,
            reasons: res.reasons,
            matchedKeywords: res.matchedKeywords
          });
        }
      });
    });

    return pairs.sort(function (a, b) { return b.score - a.score; });
  }

  function scoreVerificationAnswer(expected, provided) {
    if (!expected || !expected.trim()) return 75;
    if (!provided || !provided.trim()) return 0;

    const norm = function (s) {
      return s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    };

    const expNorm = norm(expected);
    const provNorm = norm(provided);

    if (!expNorm || !provNorm) return 0;
    if (provNorm === expNorm || provNorm.indexOf(expNorm) !== -1 || expNorm.indexOf(provNorm) !== -1) {
      return 96;
    }

    const expTokens = tokenize(expected);
    const provTokens = tokenize(provided);
    if (expTokens.length === 0) return 50;

    let hits = 0;
    expTokens.forEach(function (et) {
      const matched = provTokens.some(function (pt) {
        return pt === et || (et.length >= 3 && pt.indexOf(et) !== -1) || (pt.length >= 3 && et.indexOf(pt) !== -1);
      });
      if (matched) hits += 1;
    });

    return Math.min(95, Math.round((hits / expTokens.length) * 100));
  }

  global.CampusFindMatching = {
    tokenize: tokenize,
    scorePair: scorePair,
    findMatchesForItem: findMatchesForItem,
    findAllMatchPairs: findAllMatchPairs,
    scoreVerificationAnswer: scoreVerificationAnswer
  };
})(window);
