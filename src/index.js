#!/usr/bin/env node

const { Command } = require('commander');
const ISOUpdater = require('./isoUpdater');
const chalk = require('chalk');
const fs = require('fs-extra');
const path = require('path');

const program = new Command();

program
  .name('iso-updater')
  .description('替換 ISO 檔案中的 asar 檔案並重新上傳')
  .version('1.0.0');

program
  .command('update')
  .description('下載 ISO，替換 asar 檔案，重新打包並上傳')
  .requiredOption('-u, --url <url>', 'ISO 下載 URL')
  .requiredOption('-a, --asar <path>', '新的 asar 檔案路徑')
  .option('-t, --target <path>', '要替換的目標 asar 檔案路徑 (相對於 ISO 根目錄)')
  .option('-o, --output <name>', '輸出 ISO 檔案名稱')
  .option('--upload-url <url>', '上傳 URL (如果與下載 URL 不同)')
  .option('--upload-method <method>', '上傳方法 (PUT, POST)', 'PUT')
  .option('--temp-dir <dir>', '臨時檔案目錄', './temp')
  .option('--keep-temp', '保留臨時檔案')
  .option('--cleanup', '上傳完成後自動刪除本地 ISO 檔案')
  .option('--headers <headers>', '額外的 HTTP 標頭 (JSON 格式)')
  .action(async (options) => {
    try {
      console.log(chalk.cyan('🚀 ISO 更新工具啟動\n'));
      
      // 驗證輸入檔案
      if (!await fs.pathExists(options.asar)) {
        console.error(chalk.red(`錯誤: asar 檔案不存在: ${options.asar}`));
        process.exit(1);
      }
      
      // 解析額外標頭
      let headers = {};
      if (options.headers) {
        try {
          headers = JSON.parse(options.headers);
        } catch (error) {
          console.error(chalk.red('錯誤: 無法解析 headers JSON'));
          process.exit(1);
        }
      }
      
      // 準備上傳配置
      const uploadConfig = {
        url: options.uploadUrl || options.url,
        method: options.uploadMethod,
        headers: headers,
        deleteLocalFile: options.cleanup
      };
      
      // 創建 ISO 更新器
      const updater = new ISOUpdater({
        tempDir: options.tempDir,
        keepTempFiles: options.keepTemp
      });
      
      // 執行更新流程
      const result = await updater.processISO({
        isoUrl: options.url,
        newAsarPath: path.resolve(options.asar),
        targetAsarPath: options.target,
        uploadConfig: uploadConfig,
        outputIsoName: options.output
      });
      
      if (result.success) {
        console.log(chalk.green('\n🎉 ISO 更新完成！'));
        console.log(chalk.gray(`替換的 asar 檔案: ${result.replacedAsar}`));
      } else {
        console.error(chalk.red('\n❌ ISO 更新失敗'));
        process.exit(1);
      }
      
    } catch (error) {
      console.error(chalk.red('執行錯誤:'), error.message);
      process.exit(1);
    }
  });

program
  .command('list-asar')
  .description('列出 ISO 檔案中的所有 asar 檔案')
  .requiredOption('-u, --url <url>', 'ISO 下載 URL')
  .option('--temp-dir <dir>', '臨時檔案目錄', './temp')
  .option('--keep-temp', '保留臨時檔案')
  .action(async (options) => {
    try {
      console.log(chalk.cyan('🔍 搜索 ISO 中的 asar 檔案\n'));
      
      const updater = new ISOUpdater({
        tempDir: options.tempDir,
        keepTempFiles: options.keepTemp
      });
      
      const asarFiles = await updater.listAsarFiles(options.url);
      
      if (asarFiles.length === 0) {
        console.log(chalk.yellow('未找到任何 asar 檔案'));
      } else {
        console.log(chalk.green(`找到 ${asarFiles.length} 個 asar 檔案:`));
        asarFiles.forEach((file, index) => {
          console.log(chalk.white(`  ${index + 1}. ${file.relativePath}`));
          console.log(chalk.gray(`     檔案: ${file.name}`));
        });
      }
      
    } catch (error) {
      console.error(chalk.red('執行錯誤:'), error.message);
      process.exit(1);
    }
  });

program
  .command('validate-asar')
  .description('驗證 asar 檔案的有效性')
  .requiredOption('-a, --asar <path>', 'asar 檔案路徑')
  .action(async (options) => {
    try {
      console.log(chalk.cyan('🔍 驗證 asar 檔案\n'));
      
      const updater = new ISOUpdater();
      const validation = await updater.asarReplacer.validateAsarFile(options.asar);
      
      if (validation.isValid) {
        console.log(chalk.green('✓ asar 檔案有效'));
        console.log(chalk.gray(`包含 ${validation.fileCount} 個檔案`));
        if (validation.files.length > 0) {
          console.log(chalk.gray('檔案樣例:'));
          validation.files.forEach(file => {
            console.log(chalk.gray(`  - ${file}`));
          });
        }
      } else {
        console.log(chalk.red('✗ asar 檔案無效'));
        console.log(chalk.red(`錯誤: ${validation.error}`));
        process.exit(1);
      }
      
    } catch (error) {
      console.error(chalk.red('執行錯誤:'), error.message);
      process.exit(1);
    }
  });

// 錯誤處理
process.on('uncaughtException', (error) => {
  console.error(chalk.red('未捕獲的異常:'), error.message);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error(chalk.red('未處理的 Promise 拒絕:'), reason);
  process.exit(1);
});

// 解析命令行參數
program.parse();

// 如果沒有提供任何命令，顯示幫助
if (!process.argv.slice(2).length) {
  program.outputHelp();
}