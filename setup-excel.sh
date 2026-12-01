#!/bin/bash
# ============================================================
# Excel 解析器依赖安装脚本（macOS / Linux）
# 下载浏览器版 xlsx.full.min.js，无需任何修改即可在小程序中使用。
# 安装目标是 Excel 分包 pkg-excel/utils/，避开主包 2MB 限制；详见 setup-excel.ps1 中的注释
# ============================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET="$SCRIPT_DIR/pkg-excel/utils/xlsx.min.js"
mkdir -p "$SCRIPT_DIR/pkg-excel/utils"
URL="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"

echo "[1/2] Downloading xlsx.full.min.js (browser bundle)..."
curl -sL "$URL" -o "$TARGET"

echo "[2/2] Verifying..."
PASS=true
grep -q "var XLSX" "$TARGET" || { echo "  [FAIL] var XLSX"; PASS=false; }
grep -q "make_xlsx_lib" "$TARGET" || { echo "  [FAIL] make_xlsx_lib"; PASS=false; }
grep -q "e\.read=" "$TARGET" || { echo "  [FAIL] e.read="; PASS=false; }

echo ""
if [ "$PASS" = true ]; then
    echo "SheetJS installed successfully!"
    echo "Excel parser is now ready to use."
else
    echo "Installation may have issues."
fi
