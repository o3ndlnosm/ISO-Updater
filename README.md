# ISO Updater

一個用於下載 ISO 檔案、替換其中的 asar 檔案、重新打包並上傳的工具。

## 功能特點

- 📥 從 URL 下載 ISO 檔案
- 📦 提取 ISO 檔案內容
- 🔍 自動搜索 asar 檔案
- 🔄 替換指定的 asar 檔案
- 📦 重新打包 ISO 檔案
- 📤 上傳修改後的 ISO 檔案
- ✅ 完整的驗證流程

## 安裝

```bash
# 克隆專案
git clone <repository-url>
cd ISO-Updater

# 安裝依賴
npm install

# 全局安裝 (可選)
npm link
```

## 使用方法

### 基本用法

```bash
# 更新 ISO 檔案中的 asar
node src/index.js update -u <ISO_URL> -a <NEW_ASAR_PATH>

# 指定目標 asar 檔案
node src/index.js update -u <ISO_URL> -a <NEW_ASAR_PATH> -t "app/resources/app.asar"

# 自定義輸出檔案名
node src/index.js update -u <ISO_URL> -a <NEW_ASAR_PATH> -o "modified.iso"
```

### 命令參數

#### `update` 命令

- `-u, --url <url>`: ISO 下載 URL (必需)
- `-a, --asar <path>`: 新的 asar 檔案路徑 (必需)
- `-t, --target <path>`: 要替換的目標 asar 檔案路徑 (可選)
- `-o, --output <name>`: 輸出 ISO 檔案名稱 (可選)
- `--upload-url <url>`: 上傳 URL，如果與下載 URL 不同 (可選)
- `--upload-method <method>`: 上傳方法 (PUT, POST)，默認 PUT
- `--temp-dir <dir>`: 臨時檔案目錄，默認 ./temp
- `--keep-temp`: 保留臨時檔案
- `--headers <headers>`: 額外的 HTTP 標頭 (JSON 格式)

#### `list-asar` 命令

列出 ISO 檔案中的所有 asar 檔案：

```bash
node src/index.js list-asar -u <ISO_URL>
```

#### `validate-asar` 命令

驗證 asar 檔案的有效性：

```bash
node src/index.js validate-asar -a <ASAR_PATH>
```

### 使用範例

#### 1. 基本替換

```bash
node src/index.js update \
  -u "https://example.com/myapp.iso" \
  -a "./new-app.asar"
```

#### 2. 指定目標和自定義標頭

```bash
node src/index.js update \
  -u "https://example.com/myapp.iso" \
  -a "./new-app.asar" \
  -t "resources/app.asar" \
  --headers '{"Authorization": "Bearer token123"}'
```

#### 3. 使用 POST 方法上傳

```bash
node src/index.js update \
  -u "https://example.com/myapp.iso" \
  -a "./new-app.asar" \
  --upload-method POST \
  --upload-url "https://upload.example.com/iso"
```

#### 4. 保留臨時檔案進行調試

```bash
node src/index.js update \
  -u "https://example.com/myapp.iso" \
  -a "./new-app.asar" \
  --keep-temp \
  --temp-dir "./debug-temp"
```

## 程式化使用

也可以在你的 Node.js 程式中直接使用：

```javascript
const ISOUpdater = require('./src/isoUpdater');

const updater = new ISOUpdater({
  tempDir: './temp',
  keepTempFiles: false
});

const result = await updater.processISO({
  isoUrl: 'https://example.com/myapp.iso',
  newAsarPath: './new-app.asar',
  targetAsarPath: 'resources/app.asar', // 可選
  uploadConfig: {
    url: 'https://example.com/myapp.iso',
    method: 'PUT',
    headers: {
      'Authorization': 'Bearer token123'
    }
  },
  outputIsoName: 'modified.iso' // 可選
});

if (result.success) {
  console.log('更新成功!');
} else {
  console.error('更新失敗:', result.error);
}
```

### 只列出 asar 檔案

```javascript
const asarFiles = await updater.listAsarFiles('https://example.com/myapp.iso');
console.log('找到的 asar 檔案:', asarFiles);
```

## 依賴項

- `axios`: HTTP 請求
- `node-7z`: ISO 檔案提取和壓縮
- `@electron/asar`: asar 檔案操作
- `fs-extra`: 檔案系統操作
- `chalk`: 終端顏色輸出
- `commander`: CLI 介面
- `form-data`: 多部分表單上傳

## 注意事項

1. **7-Zip 依賴**: 需要系統安裝 7-Zip 或 p7zip
   - Windows: 安裝 7-Zip
   - macOS: `brew install p7zip`
   - Linux: `sudo apt-get install p7zip-full`

2. **檔案大小**: ISO 檔案通常很大，確保有足夠的磁碟空間

3. **網路**: 下載和上傳大檔案需要穩定的網路連接

4. **權限**: 確保有權限讀寫臨時目錄和目標檔案

5. **中文目錄名稱支援**:
   - macOS/Linux 上的 ISO 創建工具（mkisofs, xorriso）對長中文目錄名稱支援有限
   - 建議在 Windows 環境中使用本工具以獲得最佳的中文字符支援
   - Windows 上可使用 ImgBurn、CDImage 等工具進行 ISO 創建

## 已知問題

### 中文長目錄名稱截斷問題

**問題描述**: 在 macOS/Linux 環境中，包含長中文目錄名稱的 ISO 檔案在重新打包時可能被截斷。

**原因**: ISO 9660 格式的字符長度限制和 Unix 工具的 Unicode 處理差異。

**解決方案**:
1. **推薦**: 在 Windows 環境中運行本工具
2. 使用 Windows 原生 ISO 創建工具（如 ImgBurn）
3. 考慮使用 UDF 格式（如果目標系統支援）

**Windows 環境設置**:
```bash
# 1. 克隆項目到 Windows
git clone <repository-url>
cd ISO-Updater

# 2. 安裝 Node.js 和依賴
npm install

# 3. 安裝 7-Zip 到 Windows
# 下載並安裝: https://www.7-zip.org/

# 4. 運行工具
node src/index.js update -u <ISO_URL> -a <ASAR_PATH>
```

## 錯誤處理

工具包含完整的錯誤處理和驗證：

- 檔案存在性檢查
- asar 檔案格式驗證
- ISO 檔案完整性驗證
- 上傳結果驗證
- 自動清理臨時檔案

## 授權

MIT License