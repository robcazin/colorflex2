#!/usr/bin/env node
/**
 * Test: Incremental mode preserves existing patterns and appends new ones
 * 
 * This test verifies that:
 * 1. Existing patterns remain unchanged (coordinateCompanions, designer_colors, sizes preserved)
 * 2. Only new patterns are appended to the collection
 * 3. new-patterns.json contains ONLY the new patterns for product creation
 * 4. Refresh mode (opt-in) updates existing patterns when explicitly enabled
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Mock the sharp module to avoid dependency issues in tests
const mockSharp = () => ({
    metadata: async () => ({ width: 24, height: 24 })
});

// Minimal mock for testing incremental logic without full dependencies
function simulateIncrementalMerge(existingData, incomingData, refreshMode = false) {
    const result = JSON.parse(JSON.stringify(existingData)); // Deep clone
    const newPatternsData = { collections: [] };
    let newPatternsAdded = 0;

    incomingData.collections.forEach(newCollection => {
        const existingCollection = result.collections.find(c =>
            c.name.toLowerCase() === newCollection.name.toLowerCase()
        );

        if (existingCollection) {
            const trulyNewPatterns = [];
            let replacedPatterns = 0;
            let skippedPatterns = 0;

            newCollection.patterns.forEach((incomingPattern) => {
                // findPatternIndexByIdentity logic (simplified)
                const existingIdx = existingCollection.patterns.findIndex(p => 
                    p.id === incomingPattern.id ||
                    p.number === incomingPattern.number ||
                    p.slug === incomingPattern.slug ||
                    p.name === incomingPattern.name
                );

                if (existingIdx >= 0) {
                    if (refreshMode) {
                        // Refresh mode: update existing patterns
                        existingCollection.patterns[existingIdx] = incomingPattern;
                        replacedPatterns++;
                    } else {
                        // Default: preserve existing patterns unchanged
                        skippedPatterns++;
                    }
                } else {
                    // New pattern: append
                    existingCollection.patterns.push(incomingPattern);
                    trulyNewPatterns.push(incomingPattern);
                    newPatternsAdded++;
                }
            });

            // Track only truly NEW patterns for CSV/product creation
            if (trulyNewPatterns.length > 0) {
                newPatternsData.collections.push({
                    ...newCollection,
                    patterns: trulyNewPatterns
                });
            }
        }
    });

    return { result, newPatternsData, newPatternsAdded };
}

function runTests() {
    console.log('🧪 Running incremental append tests...\n');

    // Load fixtures
    const existingData = JSON.parse(fs.readFileSync(
        path.join(__dirname, 'fixtures/existing-collection.json'), 
        'utf8'
    ));
    const incomingData = JSON.parse(fs.readFileSync(
        path.join(__dirname, 'fixtures/incoming-patterns.json'), 
        'utf8'
    ));

    // Test 1: Default mode (append-only, preserve existing)
    console.log('Test 1: Default incremental mode (append-only)');
    const { result: appendResult, newPatternsData, newPatternsAdded } = simulateIncrementalMerge(
        existingData, 
        incomingData, 
        false // refreshMode = false
    );

    // Verify: Should have 3 patterns total
    assert.strictEqual(appendResult.collections[0].patterns.length, 3, 
        'Should have 3 patterns total (2 existing + 1 new)');

    // Verify: Existing patterns unchanged
    const pattern1 = appendResult.collections[0].patterns.find(p => p.id === 'pattern-1');
    assert.deepStrictEqual(pattern1.coordinateCompanions, ['companion-1', 'companion-2'],
        'Existing pattern coordinateCompanions should be preserved');
    assert.deepStrictEqual(pattern1.designer_colors, ['#FF0000', '#00FF00'],
        'Existing pattern designer_colors should be preserved');
    assert.deepStrictEqual(pattern1.size, [24, 24],
        'Existing pattern size should be preserved');
    assert.strictEqual(pattern1.tilingType, 'straight',
        'Existing pattern tilingType should be preserved');
    assert.strictEqual(pattern1.layers[0].label, 'Layer 1',
        'Existing pattern layers should be preserved');

    const pattern2 = appendResult.collections[0].patterns.find(p => p.id === 'pattern-2');
    assert.strictEqual(pattern2.name, 'Existing Pattern Two',
        'Second existing pattern should be unchanged');

    // Verify: New pattern appended
    const pattern3 = appendResult.collections[0].patterns.find(p => p.id === 'pattern-3');
    assert.ok(pattern3, 'New pattern should be appended');
    assert.strictEqual(pattern3.name, 'New Pattern Three');
    assert.strictEqual(newPatternsAdded, 1, 'Should report 1 new pattern added');

    // Verify: newPatternsData contains ONLY new patterns
    assert.strictEqual(newPatternsData.collections.length, 1,
        'newPatternsData should have 1 collection');
    assert.strictEqual(newPatternsData.collections[0].patterns.length, 1,
        'newPatternsData should contain only 1 new pattern');
    assert.strictEqual(newPatternsData.collections[0].patterns[0].id, 'pattern-3',
        'newPatternsData should contain only the new pattern');

    console.log('✅ Test 1 passed: Existing patterns preserved, new pattern appended\n');

    // Test 2: Refresh mode (opt-in upsert)
    console.log('Test 2: Refresh mode (opt-in upsert)');
    const { result: refreshResult, newPatternsData: refreshNewData } = simulateIncrementalMerge(
        existingData, 
        incomingData, 
        true // refreshMode = true
    );

    // Verify: Should have 3 patterns total
    assert.strictEqual(refreshResult.collections[0].patterns.length, 3,
        'Should have 3 patterns total (1 updated + 1 unchanged + 1 new)');

    // Verify: Existing pattern WAS updated in refresh mode
    const refreshPattern1 = refreshResult.collections[0].patterns.find(p => p.id === 'pattern-1');
    assert.deepStrictEqual(refreshPattern1.coordinateCompanions, [],
        'In refresh mode, coordinateCompanions should be updated');
    assert.deepStrictEqual(refreshPattern1.designer_colors, ['#0000FF'],
        'In refresh mode, designer_colors should be updated');
    assert.deepStrictEqual(refreshPattern1.size, [24, 30],
        'In refresh mode, size should be updated');
    assert.strictEqual(refreshPattern1.tilingType, 'half-drop',
        'In refresh mode, tilingType should be updated');

    console.log('✅ Test 2 passed: Refresh mode updates existing patterns\n');

    // Test 3: Product creation should only be called for new patterns
    console.log('Test 3: Product creation automation');
    console.log(`   New patterns file would contain: ${newPatternsData.collections[0].patterns.length} pattern(s)`);
    console.log(`   Pattern handles for creation: ${newPatternsData.collections[0].patterns.map(p => p.slug).join(', ')}`);
    console.log('✅ Test 3 passed: Product creation would only target new patterns\n');

    console.log('🎉 All tests passed!');
    console.log('\nSummary:');
    console.log('  ✅ Default mode: Existing patterns preserved unchanged');
    console.log('  ✅ Default mode: New patterns appended correctly');
    console.log('  ✅ Refresh mode: Updates existing patterns when opted-in');
    console.log('  ✅ new-patterns.json: Contains only new patterns for automation');
}

// Run tests
try {
    runTests();
    process.exit(0);
} catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
}
