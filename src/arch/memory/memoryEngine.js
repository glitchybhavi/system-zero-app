// Pure Memory Organization & Hierarchy simulation engine for System Zero

export const TOTAL_CACHE_LINES = 8;
export const PAGE_SIZE_BYTES = 256; // 8-bit page offset (0x00 - 0xFF)
export const TOTAL_RAM_KB = 256;

const BLOCK_COLORS = [
  '#ff6b00',
  '#1fd655',
  '#8054e8',
  '#ffcc00',
  '#ff007f',
  '#f59e0b',
];

/**
 * Computes Effective Access Time (EAT) across L1, optional L2, and Main RAM.
 */
export function calculateEffectiveAccessTime({
  l1HitRate = 0.9,
  l2Enabled = true,
  l2HitRate = 0.75,
  l1LatencyNs = 1,
  l2LatencyNs = 4,
  ramLatencyNs = 65,
}) {
  const h1 = Math.max(0, Math.min(1, l1HitRate));
  const h2 = Math.max(0, Math.min(1, l2HitRate));

  let eatNs;
  if (l2Enabled) {
    const l2Access = l1LatencyNs + l2LatencyNs;
    const ramAccess = l1LatencyNs + l2LatencyNs + ramLatencyNs;
    eatNs = h1 * l1LatencyNs + (1 - h1) * (h2 * l2Access + (1 - h2) * ramAccess);
  } else {
    eatNs = h1 * l1LatencyNs + (1 - h1) * (l1LatencyNs + ramLatencyNs);
  }

  const ramOnlyNs = l1LatencyNs + ramLatencyNs;
  const speedup = eatNs > 0 ? ramOnlyNs / eatNs : 1;

  return {
    eatNs: Number(eatNs.toFixed(2)),
    ramOnlyNs,
    speedup: Number(speedup.toFixed(2)),
    l1MissRate: Number(((1 - h1) * 100).toFixed(1)),
  };
}

/**
 * Parses and validates a 16-bit memory address (hex 0x0000-0xFFFF or decimal 0-65535).
 */
export function parseAddress16(token) {
  const trimmed = String(token || '').trim();
  if (!trimmed) return { error: 'Address token cannot be empty' };

  let value;
  if (/^0x[0-9a-fA-F]{1,4}$/.test(trimmed)) {
    value = parseInt(trimmed.slice(2), 16);
  } else if (/^[0-9]+$/.test(trimmed)) {
    value = parseInt(trimmed, 10);
  } else {
    return { error: `"${trimmed}" is not a valid 16-bit hex (0x...) or decimal address` };
  }

  if (Number.isNaN(value) || value < 0 || value > 0xffff) {
    return { error: `Address "${trimmed}" out of 16-bit range (0x0000–0xFFFF)` };
  }

  return {
    value,
    hex: `0x${value.toString(16).toUpperCase().padStart(4, '0')}`,
  };
}

export function parseAddressList16(text) {
  const tokens = String(text || '')
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return { error: 'Enter at least one 16-bit address (e.g. 0x0040, 0x0044, 0x0140)' };
  }
  if (tokens.length > 20) {
    return { error: 'Sequence capped at 20 accesses for clear step-by-step tracing' };
  }

  const parsed = [];
  for (const token of tokens) {
    const res = parseAddress16(token);
    if (res.error) return { error: res.error };
    parsed.push(res.value);
  }

  return { addresses: parsed };
}

function getAssociativity(mapping) {
  switch (mapping) {
    case 'DIRECT':
      return 1;
    case '2WAY':
      return 2;
    case '4WAY':
      return 4;
    case 'FULL':
      return TOTAL_CACHE_LINES;
    default:
      return 1;
  }
}

/**
 * Deterministic cache mapping simulator (8 total lines).
 */
export function simulateCacheAccesses({
  addresses = [],
  mapping = 'DIRECT',
  blockSizeBytes = 16,
  replacement = 'LRU',
}) {
  const ways = getAssociativity(mapping);
  const numSets = TOTAL_CACHE_LINES / ways;
  const offsetBits = Math.round(Math.log2(blockSizeBytes));
  const indexBits = Math.round(Math.log2(numSets));
  const tagBits = 16 - offsetBits - indexBits;

  const sets = Array.from({ length: numSets }, (_, setIdx) =>
    Array.from({ length: ways }, (__, wayIdx) => ({
      setIdx,
      wayIdx,
      valid: false,
      tag: null,
      blockAddr: null,
      loadedAt: -1,
      lastUsedAt: -1,
    }))
  );

  const seenBlocks = new Set();
  const steps = [];
  let hits = 0;
  let misses = 0;

  addresses.forEach((addr, stepIdx) => {
    const bin16 = (addr & 0xffff).toString(2).padStart(16, '0');
    const offset = addr & ((1 << offsetBits) - 1);
    const setIndex = indexBits > 0 ? (addr >> offsetBits) & ((1 << indexBits) - 1) : 0;
    const tag = addr >> (offsetBits + indexBits);
    const blockAddr = addr >> offsetBits;

    const targetSet = sets[setIndex];
    const hitWayIdx = targetSet.findIndex((line) => line.valid && line.tag === tag);

    let isHit = false;
    let missType = null;
    let evictedTag = null;
    let usedWayIdx;

    if (hitWayIdx !== -1) {
      isHit = true;
      hits += 1;
      usedWayIdx = hitWayIdx;
      targetSet[hitWayIdx].lastUsedAt = stepIdx;
    } else {
      misses += 1;
      const isFirstTime = !seenBlocks.has(blockAddr);
      seenBlocks.add(blockAddr);
      missType = isFirstTime ? 'COMPULSORY' : mapping === 'FULL' ? 'CAPACITY' : 'CONFLICT';

      const emptyWayIdx = targetSet.findIndex((line) => !line.valid);
      if (emptyWayIdx !== -1) {
        usedWayIdx = emptyWayIdx;
      } else {
        let victimIdx = 0;
        for (let w = 1; w < targetSet.length; w++) {
          const metricW = replacement === 'FIFO' ? targetSet[w].loadedAt : targetSet[w].lastUsedAt;
          const metricVictim =
            replacement === 'FIFO' ? targetSet[victimIdx].loadedAt : targetSet[victimIdx].lastUsedAt;
          if (metricW < metricVictim) {
            victimIdx = w;
          }
        }
        usedWayIdx = victimIdx;
        evictedTag = targetSet[victimIdx].tag;
      }

      targetSet[usedWayIdx] = {
        setIdx: setIndex,
        wayIdx: usedWayIdx,
        valid: true,
        tag,
        blockAddr,
        loadedAt: stepIdx,
        lastUsedAt: stepIdx,
      };
    }

    steps.push({
      stepIndex: stepIdx + 1,
      address: addr,
      hex: `0x${addr.toString(16).toUpperCase().padStart(4, '0')}`,
      bin16,
      tagStr: bin16.slice(0, tagBits),
      indexStr: indexBits > 0 ? bin16.slice(tagBits, tagBits + indexBits) : '',
      offsetStr: bin16.slice(tagBits + indexBits),
      tag,
      setIndex,
      offset,
      isHit,
      missType,
      evictedTag,
      usedWayIdx,
      setsSnapshot: sets.map((s) => s.map((l) => ({ ...l }))),
    });
  });

  const total = addresses.length;
  return {
    mapping,
    ways,
    numSets,
    blockSizeBytes,
    replacement,
    bitWidths: { tagBits, indexBits, offsetBits },
    steps,
    summary: {
      total,
      hits,
      misses,
      hitRate: total > 0 ? Number(((hits / total) * 100).toFixed(1)) : 0,
    },
  };
}

/**
 * Parses 12-bit virtual addresses (e.g., 0x120) or page numbers (0-15).
 */
export function parseVirtualAddressList(text) {
  const tokens = String(text || '')
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return { error: 'Enter virtual addresses (e.g. 0x120, 0x240, 0x180, 0x310)' };
  }
  if (tokens.length > 18) {
    return { error: 'Sequence capped at 18 references for clear step-by-step tracing' };
  }

  const virtualAddresses = [];
  for (const token of tokens) {
    if (/^0x[0-9a-fA-F]{1,3}$/.test(token)) {
      virtualAddresses.push(parseInt(token.slice(2), 16));
    } else if (/^[0-9]+$/.test(token)) {
      const val = parseInt(token, 10);
      if (val < 0 || val > 4095) {
        return { error: `Virtual address ${val} out of 12-bit range (0x000–0xFFF)` };
      }
      virtualAddresses.push(val);
    } else {
      return { error: `"${token}" must be a 12-bit hex (0x000–0xFFF) or decimal value` };
    }
  }

  return { virtualAddresses };
}

/**
 * Deterministic Virtual Memory, TLB & Page Replacement simulator (256B pages -> VPN 0..15, offset 0x00..0xFF).
 */
export function simulateVirtualPaging({
  virtualAddresses = [],
  frameCount = 3,
  policy = 'LRU',
  tlbCapacity = 2,
}) {
  const safeFrames = Math.max(2, Math.min(4, frameCount));
  const vpns = virtualAddresses.map((va) => (va >> 8) & 0xf);

  const frames = Array.from({ length: safeFrames }, (_, idx) => ({
    frameIdx: idx,
    vpn: null,
    loadedAt: -1,
    lastUsedAt: -1,
  }));

  const tlb = []; // { vpn, frameIdx, lastUsedAt }
  const pageTable = {}; // vpn -> { frameIdx, valid }

  const steps = [];
  let tlbHits = 0;
  let pageTableHits = 0;
  let pageFaults = 0;

  virtualAddresses.forEach((va, stepIdx) => {
    const vpn = (va >> 8) & 0xf;
    const offset = va & 0xff;
    const vaHex = `0x${va.toString(16).toUpperCase().padStart(3, '0')}`;

    const tlbEntry = tlb.find((entry) => entry.vpn === vpn);
    let outcome;
    let frameIdx;
    let evictedVpn = null;

    if (tlbEntry) {
      outcome = 'TLB_HIT';
      tlbHits += 1;
      frameIdx = tlbEntry.frameIdx;
      tlbEntry.lastUsedAt = stepIdx;
      frames[frameIdx].lastUsedAt = stepIdx;
    } else if (pageTable[vpn]?.valid) {
      outcome = 'PAGE_TABLE_HIT';
      pageTableHits += 1;
      frameIdx = pageTable[vpn].frameIdx;
      frames[frameIdx].lastUsedAt = stepIdx;
      upsertTlb(tlb, tlbCapacity, vpn, frameIdx, stepIdx);
    } else {
      outcome = 'PAGE_FAULT';
      pageFaults += 1;

      const emptyIdx = frames.findIndex((f) => f.vpn === null);
      if (emptyIdx !== -1) {
        frameIdx = emptyIdx;
      } else {
        frameIdx = pickVictimFrame(frames, vpns, stepIdx, policy);
        evictedVpn = frames[frameIdx].vpn;
        if (evictedVpn !== null) {
          pageTable[evictedVpn] = { frameIdx: null, valid: false };
          const staleTlbIdx = tlb.findIndex((e) => e.vpn === evictedVpn);
          if (staleTlbIdx !== -1) tlb.splice(staleTlbIdx, 1);
        }
      }

      frames[frameIdx] = {
        frameIdx,
        vpn,
        loadedAt: stepIdx,
        lastUsedAt: stepIdx,
      };
      pageTable[vpn] = { frameIdx, valid: true };
      upsertTlb(tlb, tlbCapacity, vpn, frameIdx, stepIdx);
    }

    const physicalAddr = (frameIdx << 8) | offset;
    const paHex = `0x${physicalAddr.toString(16).toUpperCase().padStart(3, '0')}`;

    steps.push({
      stepIndex: stepIdx + 1,
      va,
      vaHex,
      vpn,
      offset,
      offsetHex: `0x${offset.toString(16).toUpperCase().padStart(2, '0')}`,
      outcome,
      frameIdx,
      paHex,
      evictedVpn,
      framesSnapshot: frames.map((f) => ({ ...f })),
      tlbSnapshot: tlb.map((e) => ({ ...e })),
      pageTableSnapshot: Object.entries(pageTable)
        .filter(([, info]) => info.valid)
        .map(([k, info]) => ({ vpn: Number(k), frameIdx: info.frameIdx })),
    });
  });

  return {
    frameCount: safeFrames,
    policy,
    steps,
    summary: {
      total: virtualAddresses.length,
      tlbHits,
      pageTableHits,
      pageFaults,
    },
  };
}

function upsertTlb(tlb, capacity, vpn, frameIdx, stepIdx) {
  const existing = tlb.find((e) => e.vpn === vpn);
  if (existing) {
    existing.frameIdx = frameIdx;
    existing.lastUsedAt = stepIdx;
    return;
  }
  if (tlb.length < capacity) {
    tlb.push({ vpn, frameIdx, lastUsedAt: stepIdx });
    return;
  }
  let lruIdx = 0;
  for (let i = 1; i < tlb.length; i++) {
    if (tlb[i].lastUsedAt < tlb[lruIdx].lastUsedAt) lruIdx = i;
  }
  tlb[lruIdx] = { vpn, frameIdx, lastUsedAt: stepIdx };
}

function pickVictimFrame(frames, vpns, currentIdx, policy) {
  if (policy === 'OPT') {
    let farthestUse = -1;
    let victimIdx = 0;
    frames.forEach((f, idx) => {
      const nextUse = vpns.slice(currentIdx + 1).indexOf(f.vpn);
      if (nextUse === -1) {
        if (farthestUse !== Infinity) {
          farthestUse = Infinity;
          victimIdx = idx;
        }
      } else if (nextUse > farthestUse && farthestUse !== Infinity) {
        farthestUse = nextUse;
        victimIdx = idx;
      }
    });
    return victimIdx;
  }

  let victimIdx = 0;
  for (let i = 1; i < frames.length; i++) {
    const metricI = policy === 'FIFO' ? frames[i].loadedAt : frames[i].lastUsedAt;
    const metricV = policy === 'FIFO' ? frames[victimIdx].loadedAt : frames[victimIdx].lastUsedAt;
    if (metricI < metricV) victimIdx = i;
  }
  return victimIdx;
}

/**
 * Contiguous Dynamic Partition Allocator (First-Fit, Best-Fit, Worst-Fit) with hole coalescing.
 */
export function allocateContiguousBlock({ blocks, name, sizeKb, strategy = 'FIRST_FIT', colorIndex = 0 }) {
  const freeHoles = blocks
    .map((b, idx) => ({ ...b, idx }))
    .filter((b) => b.type === 'free' && b.sizeKb >= sizeKb);

  if (freeHoles.length === 0) {
    return {
      error: `Allocation failed: no contiguous free hole >= ${sizeKb} KB (External Fragmentation).`,
      blocks,
    };
  }

  let chosenHole;
  if (strategy === 'BEST_FIT') {
    chosenHole = freeHoles.reduce((best, cur) => (cur.sizeKb < best.sizeKb ? cur : best));
  } else if (strategy === 'WORST_FIT') {
    chosenHole = freeHoles.reduce((worst, cur) => (cur.sizeKb > worst.sizeKb ? cur : worst));
  } else {
    chosenHole = freeHoles[0];
  }

  const nextBlocks = [];
  blocks.forEach((block, idx) => {
    if (idx !== chosenHole.idx) {
      nextBlocks.push(block);
      return;
    }

    nextBlocks.push({
      id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      type: 'allocated',
      name,
      startKb: block.startKb,
      sizeKb,
      color: BLOCK_COLORS[colorIndex % BLOCK_COLORS.length],
    });

    const remainder = block.sizeKb - sizeKb;
    if (remainder > 0) {
      nextBlocks.push({
        id: `hole_${block.startKb + sizeKb}`,
        type: 'free',
        name: 'Free Hole',
        startKb: block.startKb + sizeKb,
        sizeKb: remainder,
      });
    }
  });

  return { blocks: coalesceFreeHoles(nextBlocks), error: null };
}

export function freeContiguousBlock({ blocks, blockId }) {
  const updated = blocks.map((b) =>
    b.id === blockId ? { ...b, type: 'free', name: 'Free Hole', color: undefined } : b
  );
  return coalesceFreeHoles(updated);
}

export function compactContiguousBlocks({ blocks, totalSizeKb = TOTAL_RAM_KB }) {
  const allocated = blocks.filter((b) => b.type === 'allocated');
  let cursor = 0;
  const compacted = allocated.map((b) => {
    const placed = { ...b, startKb: cursor };
    cursor += b.sizeKb;
    return placed;
  });

  if (cursor < totalSizeKb) {
    compacted.push({
      id: `hole_${cursor}`,
      type: 'free',
      name: 'Free Hole',
      startKb: cursor,
      sizeKb: totalSizeKb - cursor,
    });
  }
  return compacted;
}

function coalesceFreeHoles(blocks) {
  const merged = [];
  for (const block of blocks) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === 'free' && block.type === 'free') {
      merged[merged.length - 1] = {
        ...prev,
        id: `hole_${prev.startKb}`,
        sizeKb: prev.sizeKb + block.sizeKb,
      };
    } else {
      merged.push(block);
    }
  }
  return merged;
}

export function getAllocationStats(blocks, totalSizeKb = TOTAL_RAM_KB) {
  const usedKb = blocks.filter((b) => b.type === 'allocated').reduce((s, b) => s + b.sizeKb, 0);
  const freeHoles = blocks.filter((b) => b.type === 'free');
  const freeKb = totalSizeKb - usedKb;
  const largestHoleKb = freeHoles.reduce((max, h) => Math.max(max, h.sizeKb), 0);
  const externalFragPct = freeKb > 0 ? Math.round(((freeKb - largestHoleKb) / freeKb) * 100) : 0;

  return {
    usedKb,
    freeKb,
    holeCount: freeHoles.length,
    largestHoleKb,
    externalFragPct,
  };
}
