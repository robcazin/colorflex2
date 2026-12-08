# Add Pattern Workflow - Automated Shopify Product Creation

> **Updated:** December 2026 - Automated product creation via Admin API, eliminating manual CSV import

## Overview

The `./update-collection.sh add-pattern <collection>` command now **automatically creates Shopify products** for new patterns via the Admin API, eliminating the manual CSV import step.

### Key Features

✅ **Append-Only by Default**: Existing patterns remain unchanged (preserves `coordinateCompanions`, `designer_colors`, `sizes`, `tilingType`)  
✅ **Automatic Product Creation**: Only new patterns get Shopify products created  
✅ **Opt-In Refresh Mode**: Use `refresh` or `upsert` flag to update existing patterns  
✅ **Offline Testing**: Fixture-based tests verify correct behavior  
✅ **SEO Metafields**: Matches live products exactly (verified from Zane Tweed via Admin API)  

---

## Quick Start

```bash
# Add new patterns to a collection (preserves existing, creates products for new ones)
./update-collection.sh add-pattern geometry

# That's it! No manual CSV import needed.
```

### What Happens Automatically

1. **Fetch new patterns** from Airtable
2. **Append to collections.json** (existing patterns untouched)
3. **Download images** for new patterns only
4. **Deploy** to Backblaze B2
5. **Upload collections.json** to Shopify theme assets
6. **Create Shopify products** for new patterns only via Admin API

---

## Default Behavior: Append-Only (Safe)

When you run `add-pattern`, the script:

- **Fetches** all patterns from Airtable for the collection
- **Compares** with existing `collections.json` by `id`, `number`, `slug`, or `name`
- **Skips** patterns that already exist (preserves ALL their fields)
- **Appends** only genuinely new patterns
- **Writes** `new-patterns.json` with only the new patterns
- **Creates** Shopify products for new patterns only

### Example

**Before** (collections.json has 9 patterns):
```json
{
  "collections": [{
    "name": "geometry",
    "patterns": [
      { "name": "Pattern A", "size": [24, 32], "coordinateCompanions": [...] },
      { "name": "Pattern B", ... },
      ... (7 more)
    ]
  }]
}
```

**Run**: `./update-collection.sh add-pattern geometry`

**After** (collections.json has 12 patterns, A-I unchanged, J-L new):
```json
{
  "collections": [{
    "name": "geometry",
    "patterns": [
      { "name": "Pattern A", "size": [24, 32], "coordinateCompanions": [...] }, // UNCHANGED
      { "name": "Pattern B", ... }, // UNCHANGED
      ... (7 more unchanged)
      { "name": "Pattern J", ... }, // NEW
      { "name": "Pattern K", ... }, // NEW
      { "name": "Pattern L", ... }  // NEW
    ]
  }]
}
```

**new-patterns.json** (used for product creation):
```json
{
  "collections": [{
    "name": "geometry",
    "patterns": [
      { "name": "Pattern J", ... },
      { "name": "Pattern K", ... },
      { "name": "Pattern L", ... }
    ]
  }]
}
```

**Shopify products created**: Only `geometry-pattern-j`, `geometry-pattern-k`, `geometry-pattern-l`

---

## Refresh Mode: Update Existing Patterns (Opt-In)

If you need to **update existing patterns** with fresh Airtable data (for example, to fix a metadata error), use `refresh` or `upsert`:

```bash
# Option 1: Pass refresh to cf-dl.js directly
node src/scripts/cf-dl.js false geometry shopify incremental refresh

# Option 2: Use upsert alias
node src/scripts/cf-dl.js false geometry shopify incremental upsert
```

⚠️ **Warning**: Refresh mode **replaces** existing patterns with fresh Airtable versions. This will overwrite:
- `coordinateCompanions`
- `designer_colors`
- `sizes`
- `tilingType`
- All other fields

**Use refresh mode only when you intentionally want to sync existing patterns with Airtable.**

---

## Shopify Admin API Token Setup

Product creation requires a Shopify Admin API access token with these scopes:

- `write_products`
- `read_products`
- `write_files` (for thumbnail uploads)

### Where to Store the Token

#### Local Development

Create or edit `config/local.env` (gitignored):

```bash
SHOPIFY_STORE=your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_your_admin_api_token_here
```

#### Railway Production

1. Open Railway dashboard → `colorflex2` service
2. Go to **Variables** tab
3. Add or update:
   - `SHOPIFY_STORE`: `your-store.myshopify.com`
   - `SHOPIFY_ACCESS_TOKEN`: `shpat_...`

#### Credential Files Checked (in order)

1. `config/local.env` (gitignored, recommended)
2. `.env` (repo root, gitignored)
3. `api/.env` (gitignored)

**Never commit secrets to git.** `config/local.env` is in `.gitignore`.

### Create a Shopify Admin API Token

1. Log in to Shopify admin
2. **Settings** → **Apps and sales channels** → **Develop apps**
3. **Create an app** (e.g. "ColorFlex Admin")
4. **Configure Admin API scopes**:
   - ✅ `write_products`
   - ✅ `read_products`
   - ✅ `write_files`
5. **Install app**
6. Copy the **Admin API access token** (starts with `shpat_`)
7. Add to `config/local.env` as shown above

---

## Fallback: Manual CSV Import

If the API token is missing or invalid (401 error), the script will:

1. **Fail loudly** with a clear error message
2. **Still generate CSV** at `./deployment/csv/shopify-import-<collection>-<date>.csv`
3. **Provide instructions** for manual import

### Manual Import Steps

1. Open Shopify Admin → **Products** → **Import**
2. Upload `./deployment/csv/shopify-import-geometry-20261208.csv`
3. Map metafields during import:
   - `color_flex.pattern` → Pattern filename
   - `color_flex.layer_count` → Number of layers
   - `color_flex.pattern_size` → e.g. `24x32`
   - etc.
4. Complete import

---

## Testing

Run the offline fixture test to verify correct behavior:

```bash
node tests/test-incremental-append.js
```

This test proves:

✅ Existing patterns remain unchanged  
✅ New patterns are appended  
✅ `new-patterns.json` contains only new patterns  
✅ Refresh mode updates when opted-in  

---

## Troubleshooting

### "Missing Shopify credentials" Error

**Cause**: `SHOPIFY_ACCESS_TOKEN` not found in `config/local.env`, `.env`, or `api/.env`

**Fix**: Add token to `config/local.env` as shown above

### "401 Unauthorized" Error

**Cause**: Invalid or expired token, or missing scopes

**Fix**: 
1. Verify token starts with `shpat_`
2. Check token has `write_products`, `read_products`, `write_files` scopes
3. Regenerate token if needed

### "No new patterns found"

**Cause**: All patterns from Airtable already exist in `collections.json`

**Result**: Script completes successfully, no products created (this is correct behavior)

### Existing Pattern Got Overwritten

**Cause**: Someone ran the script with `refresh` or `upsert` flag

**Fix**: 
1. Restore from git: `git checkout HEAD -- data/collections.json`
2. Or restore from backup: `./backups/collections_backup_*.tar.gz`
3. Document: Default mode is **append-only**; refresh mode must be explicit

---

## Command Reference

```bash
# Add new patterns (default: append-only, auto-create products)
./update-collection.sh add-pattern geometry

# Dry run (see what would be created without making changes)
node scripts/shopify-create-products.js geometry --new-only --dry-run

# Manual: Create products for new patterns only
node scripts/shopify-create-products.js geometry --new-only

# Manual: Update ALL patterns in a collection (refresh existing + create new)
node scripts/shopify-create-products.js geometry --update

# Skip product creation (CSV only, manual import)
./update-collection.sh add-pattern geometry --skip-products
```

---

## Implementation Details

### Files Modified

- **`src/scripts/cf-dl.js`**: 
  - Added `refreshMode` parameter (default: false)
  - Writes `new-patterns.json` in incremental mode
  - Applies pixel-aspect fix BEFORE writing JSON (bug fix)

- **`scripts/shopify-create-products.js`**:
  - Added `--new-only` flag
  - Reads `new-patterns.json` when available
  - Creates products only for patterns in that file
  - Adds SEO metafields matching live products:
    - `global.title_tag`: `{Pattern Name} - {Collection} Collection | ColorFlex Wallpaper`
    - `global.description_tag`: Fixed template with ColorFlex system mention

- **`update-collection.sh`**:
  - Passes `--new-only` to product creation in incremental mode

### Data Flow

```
Airtable
  ↓
cf-dl.js (incremental mode)
  ↓
collections.json (existing + new)
new-patterns.json (new only) ← created here
  ↓
shopify-create-products.js --new-only
  ↓
Shopify Admin API (create products for new patterns)
  ↓
new-patterns.json deleted (cleanup)
```

---

## Migration Notes

### Before (Manual CSV Import)

1. Run `./update-collection.sh add-pattern geometry`
2. **Wait for CSV generation**
3. **Open Shopify Admin**
4. **Products → Import**
5. **Upload CSV manually**
6. **Map metafields**
7. **Wait for import**

### After (Automatic API)

1. Run `./update-collection.sh add-pattern geometry`
2. **Done!** Products created automatically

---

## Related Documentation

- **`docs/DEPLOYMENT GUIDE.md`**: Full update-collection.sh commands
- **`docs/SERVICE_PROVIDERS.md`**: Where credentials are stored
- **`scripts/shopify-create-products.js`**: Product creation implementation
- **`tests/test-incremental-append.js`**: Offline fixture tests

---

*Last updated: December 2026*
