const ISODownloader = require('./downloader');
const ISOExtractor = require('./extractor');
const AsarReplacer = require('./asarReplacer');
const ISORepackager = require('./repackager');
const ISOUploader = require('./uploader');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

class ISOUpdater {
  constructor(options = {}) {
    this.tempDir = options.tempDir || './temp';
    this.keepTempFiles = options.keepTempFiles || false;
    
    this.downloader = new ISODownloader(this.tempDir);
    this.extractor = new ISOExtractor(this.tempDir);
    this.asarReplacer = new AsarReplacer(this.tempDir);
    this.repackager = new ISORepackager(this.tempDir);
    this.uploader = new ISOUploader();
  }

  async processISO(config) {
    const {
      isoUrl,
      newAsarPath,
      targetAsarPath = null,
      uploadConfig,
      outputIsoName = null
    } = config;

    let downloadedIsoPath = null;
    let extractedDir = null;
    let outputIsoPath = null;

    try {
      console.log(chalk.cyan('=== ISO 更新流程開始 ===\n'));
      
      // 步驟 1: 下載 ISO
      console.log(chalk.magenta('步驟 1: 下載 ISO 檔案'));
      downloadedIsoPath = await this.downloader.downloadISO(isoUrl);
      
      // 步驟 2: 提取 ISO
      console.log(chalk.magenta('\n步驟 2: 提取 ISO 檔案'));
      extractedDir = await this.extractor.extractISO(downloadedIsoPath);
      
      // 步驟 3: 尋找 asar 檔案
      console.log(chalk.magenta('\n步驟 3: 搜索 asar 檔案'));
      const asarFiles = await this.extractor.findAsarFiles(extractedDir);
      
      if (asarFiles.length === 0) {
        throw new Error('在 ISO 中未找到任何 asar 檔案');
      }
      
      // 確定要替換的 asar 檔案
      let targetAsar;
      if (targetAsarPath) {
        targetAsar = asarFiles.find(f => f.relativePath.includes(targetAsarPath));
        if (!targetAsar) {
          throw new Error(`找不到指定的 asar 檔案: ${targetAsarPath}`);
        }
      } else {
        // 如果未指定，使用第一個找到的 asar 檔案
        targetAsar = asarFiles[0];
        console.log(chalk.yellow(`未指定目標 asar 檔案，將使用: ${targetAsar.relativePath}`));
      }
      
      // 步驟 4: 驗證新的 asar 檔案
      console.log(chalk.magenta('\n步驟 4: 驗證新的 asar 檔案'));
      const validation = await this.asarReplacer.validateAsarFile(newAsarPath);
      if (!validation.isValid) {
        throw new Error(`新的 asar 檔案無效: ${validation.error}`);
      }
      
      // 步驟 5: 替換 asar 檔案
      console.log(chalk.magenta('\n步驟 5: 替換 asar 檔案'));
      await this.asarReplacer.replaceAsarFile(targetAsar.fullPath, newAsarPath);
      
      // 步驟 6: 重新打包 ISO
      console.log(chalk.magenta('\n步驟 6: 重新打包 ISO'));
      // 使用原始檔案名稱（不加 modified_ 前綴）以便上傳時覆蓋原檔案
      const originalFileName = path.basename(downloadedIsoPath);
      const isoName = outputIsoName || originalFileName;
      outputIsoPath = path.join(this.tempDir, isoName);
      
      // 檢測原始 ISO 的卷標
      const volumeLabel = await this.repackager.detectVolumeLabel(downloadedIsoPath);
      await this.repackager.repackageISO(extractedDir, outputIsoPath, { volumeLabel });
      
      // 步驟 7: 驗證新的 ISO
      console.log(chalk.magenta('\n步驟 7: 驗證新的 ISO'));
      const isoValidation = await this.repackager.validateISO(outputIsoPath);
      if (!isoValidation.isValid) {
        throw new Error(`新的 ISO 檔案無效: ${isoValidation.error}`);
      }
      
      // 步驟 8: 上傳 ISO
      console.log(chalk.magenta('\n步驟 8: 上傳 ISO 檔案'));
      const uploadResult = await this.uploader.uploadISO(outputIsoPath, uploadConfig);
      
      // 步驟 9: 驗證上傳
      console.log(chalk.magenta('\n步驟 9: 驗證上傳結果'));
      const uploadVerification = await this.uploader.verifyUpload(
        uploadConfig.url || uploadConfig.verifyUrl,
        isoValidation.sizeInBytes
      );
      
      console.log(chalk.cyan('\n=== ISO 更新流程完成 ===\n'));
      
      return {
        success: true,
        downloadedIso: downloadedIsoPath,
        extractedDir: extractedDir,
        modifiedIso: outputIsoPath,
        uploadResult: uploadResult,
        uploadVerification: uploadVerification,
        replacedAsar: targetAsar.relativePath
      };
      
    } catch (error) {
      console.error(chalk.red('\n=== ISO 更新流程失敗 ==='));
      console.error(chalk.red('錯誤:'), error.message);
      
      return {
        success: false,
        error: error.message,
        downloadedIso: downloadedIsoPath,
        extractedDir: extractedDir,
        modifiedIso: outputIsoPath
      };
      
    } finally {
      // 清理臨時檔案
      if (!this.keepTempFiles) {
        await this.cleanup([downloadedIsoPath, extractedDir, outputIsoPath]);
      } else {
        console.log(chalk.gray(`臨時檔案保留在: ${this.tempDir}`));
      }
    }
  }

  async cleanup(paths) {
    console.log(chalk.gray('\n清理臨時檔案...'));
    
    for (const filePath of paths) {
      if (filePath && await fs.pathExists(filePath)) {
        try {
          await fs.remove(filePath);
          console.log(chalk.gray(`✓ 已刪除: ${filePath}`));
        } catch (error) {
          console.log(chalk.yellow(`⚠ 無法刪除: ${filePath} - ${error.message}`));
        }
      }
    }
  }

  async listAsarFiles(isoUrl) {
    let downloadedIsoPath = null;
    let extractedDir = null;

    try {
      console.log(chalk.blue('下載並分析 ISO 中的 asar 檔案...'));
      
      downloadedIsoPath = await this.downloader.downloadISO(isoUrl);
      extractedDir = await this.extractor.extractISO(downloadedIsoPath);
      const asarFiles = await this.extractor.findAsarFiles(extractedDir);
      
      return asarFiles;
      
    } finally {
      if (!this.keepTempFiles) {
        await this.cleanup([downloadedIsoPath, extractedDir]);
      }
    }
  }
}

module.exports = ISOUpdater;