#!/bin/bash

echo "🏨 LOTUS LAKE Hotel Manager - Simple Install"
echo "=============================================="
echo ""
echo "This will use a pure JavaScript database (no compilation needed!)"
echo ""

# Replace files
echo "📝 Updating files..."
cp package-v2.json package.json
cp database-v2.js database.js

echo "✅ Files updated!"
echo ""

# Clean and reinstall
echo "🧹 Cleaning old installation..."
rm -rf node_modules
rm -f package-lock.json

echo "📦 Installing dependencies (this will be quick!)..."
npm install

echo ""
echo "✅ Installation complete!"
echo ""
echo "🚀 Start the app with:"
echo "   npm start"
echo ""
