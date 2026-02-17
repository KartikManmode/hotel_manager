#!/bin/bash

echo "🏨 LOTUS LAKE Hotel Manager - App Builder"
echo "=========================================="
echo ""

# Check if in correct directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found!"
    echo "Please run this script from the lotus-lake-hotel directory"
    exit 1
fi

echo "What would you like to build?"
echo ""
echo "1) Mac app only (.dmg)"
echo "2) Windows app only (.exe)"
echo "3) Both Mac and Windows"
echo "4) Cancel"
echo ""
read -p "Enter choice (1-4): " choice

case $choice in
    1)
        echo ""
        echo "🍎 Building Mac application..."
        npm run build:mac
        echo ""
        echo "✅ Mac app built!"
        echo "📁 Location: dist/LOTUS LAKE Hotel Manager-1.0.0.dmg"
        ;;
    2)
        echo ""
        echo "🪟 Building Windows application..."
        echo ""
        echo "Note: Building Windows apps on Mac requires Wine."
        echo "Install Wine with: brew install --cask wine-stable"
        echo ""
        read -p "Continue? (y/n): " confirm
        if [ "$confirm" = "y" ]; then
            npm run build:win
            echo ""
            echo "✅ Windows app built!"
            echo "📁 Location: dist/LOTUS LAKE Hotel Manager Setup 1.0.0.exe"
        fi
        ;;
    3)
        echo ""
        echo "🌍 Building for both platforms..."
        echo ""
        read -p "This may take 10-15 minutes. Continue? (y/n): " confirm
        if [ "$confirm" = "y" ]; then
            npm run build
            echo ""
            echo "✅ Both apps built!"
            echo "📁 Mac: dist/LOTUS LAKE Hotel Manager-1.0.0.dmg"
            echo "📁 Windows: dist/LOTUS LAKE Hotel Manager Setup 1.0.0.exe"
        fi
        ;;
    4)
        echo "Cancelled."
        exit 0
        ;;
    *)
        echo "Invalid choice!"
        exit 1
        ;;
esac

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📦 Distribution Files Ready!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Next Steps:"
echo ""
echo "For Mac Users:"
echo "  1. Double-click the .dmg file"
echo "  2. Drag app to Applications folder"
echo "  3. Open from Applications"
echo ""
echo "For Windows Users:"
echo "  1. Double-click the .exe file"
echo "  2. Follow installation wizard"
echo "  3. App appears in Start Menu"
echo ""
echo "💡 Tip: To share data between devices:"
echo "   See CLOUD_SYNC_SETUP.md for instructions"
echo ""
