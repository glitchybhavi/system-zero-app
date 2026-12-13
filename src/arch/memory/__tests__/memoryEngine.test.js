import { describe, it, expect } from 'vitest';
import {
  TOTAL_RAM_KB,
  calculateEffectiveAccessTime,
  parseAddress16,
  parseAddressList16,
  simulateCacheAccesses,
  simulateVirtualPaging,
  allocateContiguousBlock,
  freeContiguousBlock,
  compactContiguousBlocks,
  getAllocationStats,
} from '../memoryEngine';

describe('memoryEngine pure simulation functions', () => {
  it('computes Effective Access Time (EAT) with L2 enabled and bypassed', () => {
    const withL2 = calculateEffectiveAccessTime({ l1HitRate: 0.9, l2Enabled: true, l2HitRate: 0.8 });
    expect(withL2.eatNs).toBe(2.7);
    expect(withL2.ramOnlyNs).toBe(66);
    expect(withL2.speedup).toBe(24.44);

    const noL2 = calculateEffectiveAccessTime({ l1HitRate: 0.9, l2Enabled: false });
    expect(noL2.eatNs).toBe(7.5);
  });

  it('validates 16-bit hex/decimal addresses and rejects out-of-range inputs', () => {
    expect(parseAddress16('0x004a')).toEqual({ value: 74, hex: '0x004A' });
    expect(parseAddress16('255')).toEqual({ value: 255, hex: '0x00FF' });
    expect(parseAddress16('0x10000').error).toMatch(/not a valid 16-bit/i);

    const listOk = parseAddressList16('0x0040, 64, 0x00C0');
    expect(listOk.addresses).toEqual([64, 64, 192]);
    expect(parseAddressList16('').error).toMatch(/enter at least one/i);
  });

  it('resolves Direct-Mapped conflict thrashing under 2-Way Set-Associative cache', () => {
    // 0x0040 and 0x00C0 both map to Set 4 in 8-line Direct-Mapped (16B blocks)
    const direct = simulateCacheAccesses({
      addresses: [0x0040, 0x00c0, 0x0040],
      mapping: 'DIRECT',
      blockSizeBytes: 16,
    });
    expect(direct.summary.hits).toBe(0);
    expect(direct.steps[2].missType).toBe('CONFLICT');

    const twoWay = simulateCacheAccesses({
      addresses: [0x0040, 0x00c0, 0x0040],
      mapping: '2WAY',
      blockSizeBytes: 16,
      replacement: 'LRU',
    });
    expect(twoWay.summary.hits).toBe(1);
    expect(twoWay.steps[2].isHit).toBe(true);
  });

  it('translates virtual addresses via TLB, Page Table, and LRU/OPT replacement', () => {
    const paging = simulateVirtualPaging({
      virtualAddresses: [0x120, 0x240, 0x180, 0x310, 0x450],
      frameCount: 3,
      policy: 'LRU',
    });

    expect(paging.steps[0].outcome).toBe('PAGE_FAULT');
    expect(paging.steps[2].outcome).toBe('TLB_HIT'); // VPN 1 cached from 0x120
    expect(paging.steps[2].paHex).toBe('0x080'); // Frame 0 + offset 0x80
    expect(paging.steps[4].evictedVpn).toBe(2); // LRU evicts VPN 2 (VPN 1 was touched at step 3)
  });

  it('allocates via First-Fit / Best-Fit / Worst-Fit, coalesces freed holes, and compacts', () => {
    const initial = [
      { id: 'b1', type: 'allocated', name: 'OS', startKb: 0, sizeKb: 64, color: '#00f2fe' },
      { id: 'h1', type: 'free', name: 'Free Hole', startKb: 64, sizeKb: 64 },
      { id: 'b2', type: 'allocated', name: 'App', startKb: 128, sizeKb: 64, color: '#1fd655' },
      { id: 'h2', type: 'free', name: 'Free Hole', startKb: 192, sizeKb: 64 },
    ];

    // Freeing b2 coalesces h1 + b2 + h2 into one 192 KB hole
    const freed = freeContiguousBlock({ blocks: initial, blockId: 'b2' });
    expect(freed).toHaveLength(2);
    expect(freed[1].sizeKb).toBe(192);

    // Best-Fit picks smallest fitting hole (32 KB) over 64 KB
    const fragmented = [
      { id: 'h_big', type: 'free', name: 'Free Hole', startKb: 0, sizeKb: 64 },
      { id: 'b_mid', type: 'allocated', name: 'Mid', startKb: 64, sizeKb: 160, color: '#8b5cf6' },
      { id: 'h_small', type: 'free', name: 'Free Hole', startKb: 224, sizeKb: 32 },
    ];
    const bestFit = allocateContiguousBlock({
      blocks: fragmented,
      name: 'Tiny',
      sizeKb: 24,
      strategy: 'BEST_FIT',
    });
    const placedTiny = bestFit.blocks.find((b) => b.name === 'Tiny');
    expect(placedTiny.startKb).toBe(224);

    // External fragmentation error when total free > request, but no single hole fits
    const stats = getAllocationStats(bestFit.blocks, TOTAL_RAM_KB);
    expect(stats.freeKb).toBe(72);
    const failed = allocateContiguousBlock({
      blocks: bestFit.blocks,
      name: 'TooBig',
      sizeKb: 70,
      strategy: 'FIRST_FIT',
    });
    expect(failed.error).toMatch(/external fragmentation/i);

    const compacted = compactContiguousBlocks({ blocks: bestFit.blocks, totalSizeKb: TOTAL_RAM_KB });
    expect(compacted[compacted.length - 1]).toMatchObject({ type: 'free', sizeKb: 72 });
  });
});
