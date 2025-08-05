#!/bin/bash

# 檢查參數
if [ "$#" -ne 2 ]; then
    echo "用法: $0 <源目錄> <輸出ISO路徑>"
    exit 1
fi

SOURCE_DIR="$1"
OUTPUT_ISO="$2"
TEMP_DMG="${OUTPUT_ISO%.iso}.dmg"

echo "正在創建 ISO 檔案..."

# 創建混合映像 (HFS+/ISO)
hdiutil create -srcfolder "$SOURCE_DIR" -volname "Hanlin" -fs HFS+ -format UDRW "$TEMP_DMG"

# 轉換為 ISO 格式
hdiutil convert "$TEMP_DMG" -format UDTO -o "${OUTPUT_ISO%.iso}"

# 重命名為 .iso
mv "${OUTPUT_ISO%.iso}.cdr" "$OUTPUT_ISO"

# 清理臨時檔案
rm -f "$TEMP_DMG"

echo "ISO 創建完成: $OUTPUT_ISO"