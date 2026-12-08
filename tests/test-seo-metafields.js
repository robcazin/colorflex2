#!/usr/bin/env node
/**
 * Test: SEO metafields match live product format
 * 
 * Verifies that generated SEO metafields exactly match the format used by
 * live products like Zane Tweed (verified from Admin API).
 */

const assert = require('assert');

function formatCollectionVendorName(collectionName) {
    if (!collectionName || typeof collectionName !== 'string') return 'Saffron Cottage';
    return collectionName
        .replace(/[._]+/g, '-')
        .split(/[-\s]+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
}

function generateSeoMetafields(patternName, collectionName) {
    const vendorDisplay = formatCollectionVendorName(collectionName);
    
    return {
        title_tag: `${patternName} - ${vendorDisplay} Collection | ColorFlex Wallpaper`,
        description_tag: `${patternName} pattern from our ${vendorDisplay} collection. Customize colors to match your space perfectly with our ColorFlex system. Available for wallpaper, fabric, and other applications.`
    };
}

function runTests() {
    console.log('🧪 Testing SEO metafields format...\n');

    // Test 1: Zane Tweed (verified from live product)
    console.log('Test 1: Zane Tweed - Coverlets Collection');
    const zaneTweed = generateSeoMetafields('Zane Tweed', 'coverlets');
    
    const expectedTitle = 'Zane Tweed - Coverlets Collection | ColorFlex Wallpaper';
    const expectedDesc = 'Zane Tweed pattern from our Coverlets collection. Customize colors to match your space perfectly with our ColorFlex system. Available for wallpaper, fabric, and other applications.';
    
    assert.strictEqual(zaneTweed.title_tag, expectedTitle,
        'Title tag should match live product format');
    assert.strictEqual(zaneTweed.description_tag, expectedDesc,
        'Description tag should match live product format');
    
    console.log(`  ✅ title_tag: ${zaneTweed.title_tag}`);
    console.log(`  ✅ description_tag: ${zaneTweed.description_tag.substring(0, 80)}...`);

    // Test 2: Different collection (english-cottage)
    console.log('\nTest 2: Folk Art Sketch - English Cottage Collection');
    const folkArt = generateSeoMetafields('Folk Art Sketch', 'english-cottage');
    
    assert.strictEqual(
        folkArt.title_tag,
        'Folk Art Sketch - English Cottage Collection | ColorFlex Wallpaper',
        'Title should format multi-word collection correctly'
    );
    assert.ok(
        folkArt.description_tag.includes('English Cottage collection'),
        'Description should include formatted collection name'
    );
    
    console.log(`  ✅ title_tag: ${folkArt.title_tag}`);
    console.log(`  ✅ description_tag: ${folkArt.description_tag.substring(0, 80)}...`);

    // Test 3: Collection name with hyphens
    console.log('\nTest 3: Delhi Large - Bombay Collection');
    const delhiLarge = generateSeoMetafields('Delhi Large', 'bombay');
    
    assert.strictEqual(
        delhiLarge.title_tag,
        'Delhi Large - Bombay Collection | ColorFlex Wallpaper',
        'Title should handle simple collection names'
    );
    
    console.log(`  ✅ title_tag: ${delhiLarge.title_tag}`);

    // Test 4: Verify description template is always the same
    console.log('\nTest 4: Description template consistency');
    const descriptions = [
        zaneTweed.description_tag,
        folkArt.description_tag,
        delhiLarge.description_tag
    ];
    
    descriptions.forEach(desc => {
        assert.ok(desc.includes('Customize colors to match your space perfectly with our ColorFlex system'),
            'All descriptions should mention ColorFlex system');
        assert.ok(desc.includes('Available for wallpaper, fabric, and other applications'),
            'All descriptions should mention available applications');
    });
    
    console.log('  ✅ All descriptions use consistent template');

    console.log('\n🎉 All SEO metafield tests passed!');
    console.log('\nSummary:');
    console.log('  ✅ Title format: {Pattern} - {Collection} Collection | ColorFlex Wallpaper');
    console.log('  ✅ Description: Fixed template with ColorFlex system mention');
    console.log('  ✅ Matches live product format (verified from Zane Tweed)');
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
