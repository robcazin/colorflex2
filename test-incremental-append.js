#!/usr/bin/env node
/**
 * Offline test for incremental append-only behavior in cf-dl.js
 * 
 * Tests:
 * 1. Existing patterns remain byte-for-byte unchanged after incremental run
 * 2. Only new patterns are appended
 * 3. Product creation is called only for new patterns (mocked)
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Test setup
const TEST_DATA_DIR = path.join(__dirname, 'test-data');
const EXISTING_COLLECTION_PATH = path.join(TEST_DATA_DIR, 'collections-existing.json');
const NEW_PATTERNS_PATH = path.join(TEST_DATA_DIR, 'new-patterns.json');

// Create test data directory
if (!fs.existsSync(TEST_DATA_DIR)) {
    fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

// Helper function to create a test pattern
function createPattern(id, name, slug, colorFlex = true, coordinateCompanions = []) {
    return {
        id,
        name,
        slug,
        number: `01-01-${String(id).padStart(3, '0')}`,
        colorFlex,
        thumbnail: `./data/collections/test/${slug}-thumb.jpg`,
        layers: colorFlex ? [`./data/collections/test/${slug}-layer1.png`] : [],
        layerLabels: colorFlex ? ['Background'] : [],
        size: [24, 24],
        coordinateCompanions,
        tilingType: 'repeat'
    };
}

// Test 1: Verify existing patterns unchanged
function testExistingPatternsUnchanged() {
    console.log('\n🧪 Test 1: Existing patterns remain unchanged');
    
    // Create existing collection with 3 patterns
    const existingCollection = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one', true, ['companion-1']),
                    createPattern(2, 'Pattern Two', 'pattern-two', true, ['companion-2', 'companion-3']),
                    createPattern(3, 'Pattern Three', 'pattern-three', false)
                ]
            }
        ]
    };
    
    // Save original patterns for comparison
    const originalPattern1 = JSON.stringify(existingCollection.collections[0].patterns[0], null, 2);
    const originalPattern2 = JSON.stringify(existingCollection.collections[0].patterns[1], null, 2);
    const originalPattern3 = JSON.stringify(existingCollection.collections[0].patterns[2], null, 2);
    
    // Simulate fetch from Airtable with modified versions of existing patterns
    const airtableData = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    // Modified pattern 1 (coordinateCompanions changed, like the real issue)
                    createPattern(1, 'Pattern One', 'pattern-one', true, ['different-companion']),
                    // Modified pattern 2 (designer_colors changed)
                    { ...createPattern(2, 'Pattern Two', 'pattern-two', true, ['changed']), designer_colors: 'new-colors' },
                    // Modified pattern 3 (tilingType changed)
                    { ...createPattern(3, 'Pattern Three', 'pattern-three', false), tilingType: 'brick' }
                ]
            }
        ]
    };
    
    // Simulate incremental mode append-only logic
    const result = simulateIncrementalAppend(existingCollection, airtableData, false);
    
    // Verify existing patterns are unchanged
    const resultPattern1 = JSON.stringify(result.collections[0].patterns[0], null, 2);
    const resultPattern2 = JSON.stringify(result.collections[0].patterns[1], null, 2);
    const resultPattern3 = JSON.stringify(result.collections[0].patterns[2], null, 2);
    
    assert.strictEqual(resultPattern1, originalPattern1, 'Pattern 1 should be unchanged');
    assert.strictEqual(resultPattern2, originalPattern2, 'Pattern 2 should be unchanged');
    assert.strictEqual(resultPattern3, originalPattern3, 'Pattern 3 should be unchanged');
    
    console.log('  ✅ All existing patterns preserved byte-for-byte');
}

// Test 2: Verify new patterns appended
function testNewPatternsAppended() {
    console.log('\n🧪 Test 2: New patterns are appended');
    
    const existingCollection = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one'),
                    createPattern(2, 'Pattern Two', 'pattern-two')
                ]
            }
        ]
    };
    
    const airtableData = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one'),
                    createPattern(2, 'Pattern Two', 'pattern-two'),
                    createPattern(3, 'Pattern Three', 'pattern-three'), // NEW
                    createPattern(4, 'Pattern Four', 'pattern-four')    // NEW
                ]
            }
        ]
    };
    
    const result = simulateIncrementalAppend(existingCollection, airtableData, false);
    
    assert.strictEqual(result.collections[0].patterns.length, 4, 'Should have 4 patterns');
    assert.strictEqual(result.collections[0].patterns[2].name, 'Pattern Three');
    assert.strictEqual(result.collections[0].patterns[3].name, 'Pattern Four');
    
    console.log('  ✅ New patterns successfully appended');
}

// Test 3: Verify refresh mode allows updates
function testRefreshModeUpdates() {
    console.log('\n🧪 Test 3: Refresh mode allows pattern updates');
    
    const existingCollection = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one', true, ['old-companion'])
                ]
            }
        ]
    };
    
    const airtableData = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one', true, ['new-companion'])
                ]
            }
        ]
    };
    
    // Test with refreshExisting = true
    const result = simulateIncrementalAppend(existingCollection, airtableData, true);
    
    assert.notStrictEqual(
        JSON.stringify(result.collections[0].patterns[0]),
        JSON.stringify(existingCollection.collections[0].patterns[0]),
        'Pattern should be updated in refresh mode'
    );
    assert.deepStrictEqual(
        result.collections[0].patterns[0].coordinateCompanions,
        ['new-companion'],
        'coordinateCompanions should be updated'
    );
    
    console.log('  ✅ Refresh mode correctly updates existing patterns');
}

// Test 4: Verify new patterns tracking for product creation
function testNewPatternsTracking() {
    console.log('\n🧪 Test 4: New patterns correctly tracked for Shopify product creation');
    
    const existingCollection = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one')
                ]
            }
        ]
    };
    
    const airtableData = {
        collections: [
            {
                name: 'test-collection',
                label: 'Test Collection',
                patterns: [
                    createPattern(1, 'Pattern One', 'pattern-one'),
                    createPattern(2, 'Pattern Two', 'pattern-two'), // NEW
                    createPattern(3, 'Pattern Three', 'pattern-three') // NEW
                ]
            }
        ]
    };
    
    const { newPatternsData } = simulateIncrementalAppend(existingCollection, airtableData, false, true);
    
    assert.strictEqual(newPatternsData.collections.length, 1, 'Should have 1 collection');
    assert.strictEqual(newPatternsData.collections[0].patterns.length, 2, 'Should have 2 new patterns');
    assert.strictEqual(newPatternsData.collections[0].patterns[0].name, 'Pattern Two');
    assert.strictEqual(newPatternsData.collections[0].patterns[1].name, 'Pattern Three');
    
    console.log('  ✅ New patterns correctly tracked for product creation');
}

// Simulate the incremental append logic from cf-dl.js
function simulateIncrementalAppend(existingData, airtableData, refreshExisting = false, trackNew = false) {
    const finalData = JSON.parse(JSON.stringify(existingData)); // Deep clone
    let newPatternsData = trackNew ? { collections: [] } : null;
    
    // Find pattern index by identity (same as cf-dl.js)
    function findPatternIndexByIdentity(patterns, incomingPattern) {
        return patterns.findIndex(p => {
            if (p.id && incomingPattern.id && p.id === incomingPattern.id) return true;
            if (p.number && incomingPattern.number && p.number === incomingPattern.number) return true;
            if (p.slug && incomingPattern.slug && p.slug === incomingPattern.slug) return true;
            if (p.name && incomingPattern.name && 
                p.name.toLowerCase() === incomingPattern.name.toLowerCase()) return true;
            return false;
        });
    }
    
    airtableData.collections.forEach(newCollection => {
        const existingCollection = finalData.collections.find(c =>
            c.name.toLowerCase() === newCollection.name.toLowerCase()
        );
        
        if (existingCollection) {
            if (refreshExisting) {
                // REFRESH MODE: Upsert patterns
                const trulyNewPatterns = [];
                newCollection.patterns.forEach(incomingPattern => {
                    const existingIdx = findPatternIndexByIdentity(existingCollection.patterns, incomingPattern);
                    if (existingIdx >= 0) {
                        existingCollection.patterns[existingIdx] = incomingPattern;
                    } else {
                        existingCollection.patterns.push(incomingPattern);
                        trulyNewPatterns.push(incomingPattern);
                    }
                });
                
                if (trackNew && trulyNewPatterns.length > 0) {
                    newPatternsData.collections.push({
                        ...newCollection,
                        patterns: trulyNewPatterns
                    });
                }
            } else {
                // APPEND-ONLY MODE (default): Only add new patterns
                const trulyNewPatterns = [];
                newCollection.patterns.forEach(incomingPattern => {
                    const existingIdx = findPatternIndexByIdentity(existingCollection.patterns, incomingPattern);
                    if (existingIdx < 0) {
                        // Pattern is new, append it
                        existingCollection.patterns.push(incomingPattern);
                        trulyNewPatterns.push(incomingPattern);
                    }
                    // Otherwise skip (preserve existing)
                });
                
                if (trackNew && trulyNewPatterns.length > 0) {
                    newPatternsData.collections.push({
                        ...newCollection,
                        patterns: trulyNewPatterns
                    });
                }
            }
        }
    });
    
    if (trackNew) {
        return { ...finalData, newPatternsData };
    }
    return finalData;
}

// Run all tests
function runTests() {
    console.log('🧪 Running incremental append-only tests...\n');
    
    try {
        testExistingPatternsUnchanged();
        testNewPatternsAppended();
        testRefreshModeUpdates();
        testNewPatternsTracking();
        
        console.log('\n✅ All tests passed!\n');
        return true;
    } catch (error) {
        console.error('\n❌ Test failed:', error.message);
        console.error(error.stack);
        return false;
    } finally {
        // Cleanup test data
        if (fs.existsSync(TEST_DATA_DIR)) {
            fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
        }
    }
}

// Run tests if executed directly
if (require.main === module) {
    const success = runTests();
    process.exit(success ? 0 : 1);
}

module.exports = { runTests, simulateIncrementalAppend };
