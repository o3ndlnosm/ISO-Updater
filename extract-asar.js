const ISODownloader = require('./src/downloader');
const ISOExtractor = require('./src/extractor');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

async function extractAsarFromISO() {
  const isoUrl = 'https://hanlin-album.s3.ap-northeast-1.amazonaws.com/sources/win/114%E4%B8%8A%E7%BF%B0%E6%9E%97%E5%9C%8B%E5%B0%8F6%E5%B9%B4%E7%B4%9A%E9%A1%8C%E5%BA%AB.3.47.01-x64-ecs-macros-test-runtime-on-cd.iso';
  const tempDir = './temp';
  const outputDir = './extracted-asar';

  const downloader = new ISODownloader(tempDir);
  const extractor = new ISOExtractor(tempDir);

  try {
    // 確保輸出目錄存在
    await fs.ensureDir(outputDir);

    // 步驟 1: 下載 ISO
    console.log(chalk.cyan('=== 開始提取 app.asar ===\n'));
    console.log(chalk.magenta('步驟 1: 下載 ISO 檔案'));
    const downloadedIsoPath = await downloader.downloadISO(isoUrl, '翰林國小6年級題庫.iso');

    // 步驟 2: 提取 ISO
    console.log(chalk.magenta('\n步驟 2: 提取 ISO 檔案'));
    const extractedDir = await extractor.extractISO(downloadedIsoPath);

    // 步驟 3: 搜尋 asar 檔案
    console.log(chalk.magenta('\n步驟 3: 搜尋 asar 檔案'));
    const asarFiles = await extractor.findAsarFiles(extractedDir);

    if (asarFiles.length === 0) {
      console.log(chalk.red('未找到任何 asar 檔案'));
      return;
    }

    // 尋找 app.asar
    const appAsar = asarFiles.find(f => f.name === 'app.asar');
    
    if (appAsar) {
      console.log(chalk.green(`\n✓ 找到 app.asar: ${appAsar.relativePath}`));
      
      // 複製 app.asar 到輸出目錄
      const outputPath = path.join(outputDir, 'app.asar');
      await fs.copy(appAsar.fullPath, outputPath);
      
      console.log(chalk.green(`✓ app.asar 已提取到: ${outputPath}`));
      
      // 顯示檔案資訊
      const stats = await fs.stat(outputPath);
      const fileSizeInMB = stats.size / (1024 * 1024);
      console.log(chalk.gray(`  檔案大小: ${fileSizeInMB.toFixed(2)} MB`));
    } else {
      console.log(chalk.yellow('未找到 app.asar 檔案'));
      console.log(chalk.yellow('找到的 asar 檔案列表:'));
      asarFiles.forEach((file, index) => {
        console.log(chalk.gray(`  ${index + 1}. ${file.relativePath}`));
      });
    }

    console.log(chalk.cyan('\n=== 完成 ==='));

  } catch (error) {
    console.error(chalk.red('錯誤:'), error.message);
  }
}

// 執行提取
extractAsarFromISO();